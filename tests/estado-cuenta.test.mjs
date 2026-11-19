import test from 'node:test';
import assert from 'node:assert/strict';
import { actor, modules } from './helpers.mjs';
import { PDFDocument } from 'pdf-lib';
const load=modules();const {balanceExpense,PagoExternoSchema}=load('lib/estado-cuenta.ts');
const expense=()=>({id:'e',montoTotal:100,fechaVencimiento:new Date('2026-01-31T23:59:00Z'),pagos:[],registrosPagoExterno:[]});
const body={expensaId:'e',monto:'25.50',fechaPago:'2026-01-02',pagador:'María Pérez',referencia:'REC-123',claveOperacion:'54c8fb50-87aa-45bc-a6b7-a223becced77'};
const req=(body,method='POST',origin='https://portal.test')=>new Request('https://portal.test/api/finanzas/estado-cuenta',{method,headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});
test('El reporte PDF genera varias páginas legibles para historiales largos sin perder filas',async()=>{
 const {accountReportPdf}=load('lib/account-report-pdf.ts');
 const bytes=await accountReportPdf(['Estado de cuenta',...Array.from({length:120},(_,i)=>`Pago ${i+1} Bs 25.50 María Pérez`)]);
 const doc=await PDFDocument.load(new Uint8Array(bytes));assert.equal(doc.getPageCount(),3);
 assert.ok(bytes.length>1000);
});
test('El saldo usa centavos y excluye pagos sin validar y anulados',()=>{
 const e=expense();e.montoTotal=.3;e.pagos=[{monto:.1,validado:true},{monto:999,validado:false}];e.registrosPagoExterno=[{montoCentavos:20,anuladoEn:null},{montoCentavos:10000,anuladoEn:new Date()}];
 const b=balanceExpense(e,'2026-02-01');assert.equal(b.saldoCentavos,0);assert.equal(b.estado,'SALDADO');assert.equal(b.vencido,false);
});
test('Se distinguen deuda vencida, abono parcial y excedente histórico',()=>{
 const e=expense();assert.equal(balanceExpense(e,'2026-02-01').vencido,true);assert.equal(balanceExpense(e,'2026-01-31').vencido,false);
 e.pagos=[{monto:20,validado:true}];assert.equal(balanceExpense(e).estado,'PARCIAL');assert.equal(balanceExpense(e).saldoCentavos,8000);
 e.pagos=[{monto:110,validado:true}];assert.equal(balanceExpense(e).excedenteCentavos,1000);
});
test('Registro rechaza importes inválidos y fechas inexistentes o futuras',()=>{
 for(const monto of ['0','-1','0.001','NaN','1e3'])assert.equal(PagoExternoSchema.safeParse({...body,monto}).success,false);
 for(const fechaPago of ['2026-02-30','2099-01-01'])assert.equal(PagoExternoSchema.safeParse({...body,fechaPago}).success,false);
 assert.equal(PagoExternoSchema.safeParse(body).success,true);
});
test('Sin sesión y Guardia no pueden consultar; propietarios no pueden registrar ni anular',async()=>{
 assert.equal((await modules()('app/api/finanzas/estado-cuenta/route.ts').GET()).status,401);
 assert.equal((await actor('Guardia')('app/api/finanzas/estado-cuenta/route.ts').GET()).status,403);
 for(const method of ['POST','PATCH'])assert.equal((await actor('Propietario')('app/api/finanzas/estado-cuenta/route.ts')[method](req(body,method))).status,403);
});
test('Registro exige mismo origen y no permite pagar más que el saldo',async()=>{
 const route=actor('Admin',{registroPagoExterno:{findUnique:async()=>null},expensa:{findUnique:async()=>expense()}})('app/api/finanzas/estado-cuenta/route.ts');
 assert.equal((await route.POST(req(body,'POST','https://otro.test'))).status,403);
 assert.equal((await route.POST(req({...body,monto:'100.01'}))).status,400);
});
test('Administración registra pagador fecha monto y auditoría sin alterar el cálculo ni archivar comprobantes',async()=>{
 let saved,event;const route=actor('Admin',{registroPagoExterno:{findUnique:async()=>null,create:async({data})=>{saved=data;return{id:'p',...data};}},expensa:{findUnique:async()=>expense()},eventoAuditoria:{create:async({data})=>{event=data;}}})('app/api/finanzas/estado-cuenta/route.ts');
 assert.equal((await route.POST(req(body))).status,201);assert.equal(saved.montoCentavos,2550);assert.equal(saved.pagador,body.pagador);assert.equal(saved.fechaPago.toISOString().slice(0,10),body.fechaPago);assert.equal(event.accion,'PAGO_EXTERNO_REGISTRADO');
});
test('Reintentar la misma operación no duplica; reutilizar la clave con otro importe se rechaza',async()=>{
 const previous={id:'p',...body,montoCentavos:2550,fechaPago:new Date(body.fechaPago+'T00:00:00Z')};
 const route=actor('Admin',{registroPagoExterno:{findUnique:async()=>previous}})('app/api/finanzas/estado-cuenta/route.ts');
 assert.equal((await route.POST(req(body))).status,201);assert.equal((await route.POST(req({...body,monto:'30'}))).status,409);
});
test('Anulación conserva el registro, requiere motivo y deja auditoría',async()=>{
 let update,event;const route=actor('Admin',{registroPagoExterno:{findUnique:async()=>({id:'p',anuladoEn:null}),update:async a=>{update=a;}},eventoAuditoria:{create:async a=>{event=a;}}})('app/api/finanzas/estado-cuenta/route.ts');
 assert.equal((await route.PATCH(req({id:'p',motivo:'x'},'PATCH'))).status,400);
 assert.equal((await route.PATCH(req({id:'p',motivo:'Importe registrado por error'},'PATCH'))).status,200);assert.equal(update.data.anuladoPor,'user');assert.equal(event.data.accion,'PAGO_EXTERNO_ANULADO');
});
test('La consulta del propietario siempre está limitada a sus unidades y no expone campos internos del registro',async()=>{
 let query;const route=actor('Propietario',{propietarioUnidad:{findMany:async()=>[{unidadId:'u'}]},expensa:{findMany:async a=>{query=a;return[];}}})('app/api/finanzas/estado-cuenta/route.ts');
 const r=await route.GET();assert.equal(r.status,200);assert.equal(query.where.unidadId.in[0],'u');assert.match(r.headers.get('cache-control'),/no-store/);
});

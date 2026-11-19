import { config } from "dotenv";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes, createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import { PDFDocument, StandardFonts } from "pdf-lib";
config({path:[".env.local",".env"],quiet:true});
// Registros de ejemplo solicitados para una presentación. No son movimientos reales.
// Los IDs reservados permiten repetir la carga sin duplicar ni alterar otros registros.
const prefix="presentacion-20261016-";
const id=(type,i)=>`${prefix}${type}-${i}`;
const pool=new Pool({connectionString:process.env.DATABASE_URL,max:2,connectionTimeoutMillis:15000});
const db=new PrismaClient({adapter:new PrismaPg(pool)});
const now=new Date();
const parts=new Intl.DateTimeFormat("en",{timeZone:"America/La_Paz",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
const val=t=>Number(parts.find(p=>p.type===t).value);
const year=val("year"), month=val("month")-1,day=val("day");
const date=(offset=0)=>new Date(Date.UTC(year,month,day+offset));
const calendar=(m,d=1)=>new Date(Date.UTC(year,month+m,d));
const people=[['Carlos','Vargas Rojas','Lucía','Mendoza Soto'],['Elena','Salazar Ríos','Andrés','Quiroga León'],['Miguel','Arce Flores','Valeria','Rojas Cruz'],['Patricia','Rivera López','Daniel','Vega Ortiz'],['José','Aguilar Ruiz','Camila','Suárez Lima'],['Mónica','Torres Paz','Gabriel','Castro Gil'],['Fernando','López Arias','Natalia','Morales Díaz']];
const spaces=['Salón de copropietarios','Churrasquero','Sala de reuniones','Terraza social','Sala de lectura','Sala de juegos','Patio de actividades'];
const cats=['ENERGIA_COMUN','ALUMBRADO_PUBLICO','ASCENSOR','LIMPIEZA','SEGURIDAD','MANTENIMIENTO','AGUA_COMUN'];
const services=['Electricidad de pasillos y escaleras','Alumbrado del acceso exterior','Servicio mensual del ascensor','Limpieza de espacios comunes','Servicio de portería','Revisión de bomba de agua','Agua utilizada en áreas comunes'];
const amounts=[350,120,420,560,900,210,140];
const notices=['Horario de limpieza de pasillos','Mantenimiento preventivo del ascensor','Reunión de copropietarios','Cuidado de las áreas comunes','Registro de visitas en portería','Uso del salón de copropietarios','Revisión de medidores de agua'];
const messages=['La limpieza de los pasillos se realiza los lunes y jueves desde las 09:00. Por favor, mantenga despejada la circulación.','El ascensor tendrá una revisión preventiva. Administración comunicará el horario de intervención antes del trabajo.','Se convoca a los propietarios a la reunión mensual en el salón. Los temas previstos son gastos comunes y mantenimiento.','Al finalizar una reserva, revise que el espacio quede limpio y que las luces estén apagadas.','Avise con anticipación a portería cuando espere una visita e indique el departamento de destino.','Las reservas del salón deben respetar el horario aprobado y la capacidad del ambiente.','El personal autorizado revisará las lecturas de agua. Se solicita facilitar el acceso a los medidores.'];
async function detailPdf(unit,total,reference){
 const pdf=await PDFDocument.create();const page=pdf.addPage();const font=await pdf.embedFont(StandardFonts.Helvetica);
 const lines=['Detalle de expensas',`Departamento: ${unit}`,`Periodo: ${month+1}/${year}`,`Importe del periodo: Bs ${total.toFixed(2)}`,`Referencia: ${reference}`,'Documento adjunto para revision de administracion.'];
 lines.forEach((t,i)=>page.drawText(t,{x:55,y:770-i*28,size:12,font}));return Buffer.from(await pdf.save());
}
async function main(){
 const admin=await db.usuario.findFirst({where:{activo:true,rol:{nombre:{in:['ADMIN','Admin','Administrador']}}},select:{id:true}});
 if(!admin)throw Error('No se encontró administrador activo');
 const existing=await db.usuario.findUnique({where:{id:id('cuenta-propietario',1)}});
 const password=existing?null:randomBytes(15).toString('base64url');
 const hash=password?await bcrypt.hash(password,12):null;
 const receipts=await Promise.all(people.map(async(_,i)=>{const water=(8+i)*4.5;const total=water+12+(i<3?365.72:365.71);return detailPdf(`C-${(i+1)*100+1}`,total,`EXP-${year}-${month+1}-${String(i+1).padStart(3,'0')}`);}));
 const summary=await db.$transaction(async tx=>{
  const rolOwner=await tx.rol.upsert({where:{nombre:'PROPIETARIO'},update:{},create:{nombre:'PROPIETARIO'}});
  const rolTenant=await tx.rol.upsert({where:{nombre:'INQUILINO'},update:{},create:{nombre:'INQUILINO'}});
  for(let i=1;i<=7;i++){
   const [first,last,tf,tl]=people[i-1];const unitId=id('unidad',i),ownerId=id('propietario',i),tenantId=id('inquilino',i),rentalId=id('alquiler',i);
   const ownerUser=id('cuenta-propietario',i),tenantUser=id('cuenta-inquilino',i);
   const ensure=(model,record)=>tx[model].upsert({where:{id:record.id},update:{},create:record});
   await ensure('unidad',{id:unitId,numeroNombre:`C-${i*100+1}`,bloque:i<5?'BLOQUE_A':'BLOQUE_B',piso:`PISO_${Math.min(i,6)}`,tipoUnidad:'DEPARTAMENTO',superficie:65+i*5,dormitorios:i%2+2,banos:2,tieneBalcon:i%2===1,tieneParqueo:true,numeroParqueo:`C-P${i}`,estado:'ALQUILADO',medidorAgua:`AG-C${String(i).padStart(3,'0')}`,coeficienteExpensas:1});
   await ensure('propietario',{id:ownerId,nombres:first,apellidos:last,documentoIdentidad:`CI-P-80420${i}`,genero:i%2?'MASCULINO':'FEMENINO',telefono:`7004500${i}`,email:`propietario.c${i}@correo.invalid`,tieneWhatsapp:true});
   await ensure('propietarioUnidad',{id:id('titularidad',i),propietarioId:ownerId,unidadId:unitId,cantidadHabitantes:i%3+2,fechaAdquisicion:new Date(Date.UTC(year-2,i-1,10)),vigente:true});
   await ensure('historialPropiedad',{id:id('historial',i),propietarioId:ownerId,unidadId:unitId,fechaDesde:new Date(Date.UTC(year-2,i-1,10)),motivo:'Adquisición del departamento'});
   await ensure('inquilino',{id:tenantId,nombres:tf,apellidos:tl,documentoIdentidad:`CI-I-90530${i}`,telefono:`7015600${i}`,email:`inquilino.c${i}@correo.invalid`});
   for(const [uid,role,personId,nombres,apellidos,email,key] of [[ownerUser,rolOwner.id,ownerId,first,last,`propietario.c${i}@correo.invalid`,'propietarioId'],[tenantUser,rolTenant.id,tenantId,tf,tl,`inquilino.c${i}@correo.invalid`,'inquilinoId']]){
    const account=await tx.usuario.findUnique({where:{id:uid}});
    if(!account){if(!hash)throw Error('Carga anterior incompleta: no se modificarán contraseñas');await tx.usuario.create({data:{id:uid,rolId:role,[key]:personId,nombres,apellidos,email,password:hash,activo:true}});}
   }
   await ensure('alquiler',{id:rentalId,unidadId:unitId,inquilinoId:tenantId,fechaInicio:calendar(-i),fechaFin:i===7?null:calendar(3+i),cantidadHabitantes:i%3+2,responsableExpensas:i===3?'PROPIETARIO':i===5?'COMPARTIDO':'INQUILINO',acuerdoExpensas:i===5?'Propietario e inquilino coordinan el pago de gastos comunes.':'El residente presenta el comprobante a administración.'});
   await ensure('areaComun',{id:id('area',i),nombre:spaces[i-1],descripcion:`Espacio común para ${['reuniones y celebraciones','comidas familiares','reuniones de trabajo','encuentros vecinales','lectura y estudio','actividades recreativas','actividades al aire libre'][i-1]}.`,capacidadMax:[45,20,12,25,10,15,30][i-1],horaInicio:'08:00',horaFin:'22:00'});
   await ensure('reserva',{id:id('reserva',i),unidadId:unitId,areaComunId:id('area',i),usuarioId:tenantUser,alquilerId:rentalId,fecha:date(i-1),horaInicio:'15:00',horaFin:'18:00',motivo:['Reunión familiar','Almuerzo familiar','Reunión de coordinación','Encuentro de vecinos','Sesión de lectura','Actividad infantil','Reunión de residentes'][i-1],estado:['APROBADA','PENDIENTE','APROBADA','CANCELADA','RECHAZADA','PENDIENTE','APROBADA'][i-1]});
   const visitStatus=['PROGRAMADA','EN_CURSO','FINALIZADA','CANCELADA','PROGRAMADA','FINALIZADA','PROGRAMADA'][i-1];
   await ensure('visitante',{id:id('visita',i),unidadId:unitId,usuarioId:tenantUser,alquilerId:rentalId,nombres:['Rosa','Pablo','Sandra','Luis','Teresa','Óscar','Ana'][i-1],apellidos:['Cruz','Rivera','Flores','Ríos','Arce','Vargas','Salazar'][i-1],documentoIdentidad:`V-60820${i}`,fechaVisita:date(i===3||i===6?-1:i===5?1:0),horaDesde:'08:00',horaHasta:'22:00',estado:visitStatus,horaEntrada:['EN_CURSO','FINALIZADA'].includes(visitStatus)?new Date(date(i===3||i===6?-1:0).getTime()+14*3600000):null,horaSalida:visitStatus==='FINALIZADA'?new Date(date(-1).getTime()+16*3600000):null,notas:'Visita autorizada por el residente.'});
   await ensure('comunicado',{id:id('comunicado',i),titulo:notices[i-1],contenido:messages[i-1],prioridad:i<3?'ALTA':i<6?'MEDIA':'BAJA',activo:true,fechaExpiracion:date(30)});
   await ensure('lecturaAgua',{id:id('lectura',i),unidadId:unitId,mes:month+1,anio:year,lecturaAnterior:120+i*17,lecturaActual:120+i*17+7+i,consumoM3:7+i});
   const water=(7+i)*4.5,common=i<=3?365.72:365.71,total=Math.round((water+12+common)*100)/100;
   await ensure('expensa',{id:id('expensa',i),unidadId:unitId,lecturaAguaId:id('lectura',i),mes:month+1,anio:year,cargoFijoAgua:12,tarifaAguaM3:4.5,montoAgua:water,montoMantenimiento:common,montoTotal:total,fechaEmision:calendar(0),fechaVencimiento:i<5?date(-3):date(8),desglose:{consumoM3:7+i,tarifaAguaM3:4.5,cargoFijoAgua:12,gastosComunes:common}});
   await ensure('gastoComun',{id:id('gasto',i),mes:month+1,anio:year,categoria:cats[i-1],descripcion:services[i-1],monto:amounts[i-1],fecha:date(-i),referencia:`FAC-${year}-${100+i}`,aprobado:i!==7});
   const data=receipts[i-1];await ensure('comprobanteExpensa',{id:id('comprobante',i),expensaId:id('expensa',i),usuarioId:tenantUser,archivoNombre:`Detalle-expensas-C${i}.pdf`,archivoTipo:'application/pdf',archivoDatos:data.toString('base64'),archivoSha256:createHash('sha256').update(data).digest('hex'),referencia:`EXP-${year}-${month+1}-${String(i).padStart(3,'0')}`,observacion:'Adjunto el detalle del período para su revisión.',estado:['ARCHIVADO','ARCHIVADO','PENDIENTE_REVISION','REQUIERE_CORRECCION','PENDIENTE_REVISION','ARCHIVADO','PENDIENTE_REVISION'][i-1],notaRevision:i===4?'Adjuntar una copia donde se lea la referencia completa.':i===1||i===2||i===6?'Documento revisado y conservado en el historial.':null,revisadoEn:[1,2,4,6].includes(i)?date(-1):null,revisadoPor:[1,2,4,6].includes(i)?admin.id:null});
   // Siete registros de pago: saldos completos, parciales, pendientes y una anulación.
   const paymentUnit=[1,2,3,3,4,5,7][i-1];const amountI=paymentUnit===1||paymentUnit===2?((7+paymentUnit)*4.5+12+365.72):i===3?100:i===4?50:i===5?120:i===6?200:80;
   await ensure('registroPagoExterno',{id:id('pago',i),expensaId:id('expensa',paymentUnit),montoCentavos:Math.round(amountI*100),fechaPago:date(-Math.min(i,day-1)),pagador:`${people[paymentUnit-1][2]} ${people[paymentUnit-1][3]}`,referencia:`REC-${year}-${String(401+i)}`,registradoPor:admin.id,claveOperacion:createHash('sha256').update(id('pago',i)).digest('hex'),anuladoEn:i===7?now:null,anuladoPor:i===7?admin.id:null,motivoAnulacion:i===7?'Referencia anotada en un período equivocado.':null});
   await ensure('incidencia',{id:id('incidencia',i),titulo:['Luz de pasillo intermitente','Ruido en puerta del ascensor','Grifo con fuga en terraza','Cerradura del salón atascada','Limpieza de escalera pendiente','Portón no cierra por completo','Filtración junto al depósito'][i-1],descripcion:['La luminaria del tercer piso se apaga por momentos.','Se escucha un roce al cerrar la puerta.','El grifo continúa goteando después de cerrarlo.','La llave gira con dificultad y requiere revisión.','Se observó suciedad después de los trabajos de mantenimiento.','El portón se detiene antes de completar el cierre.','Hay humedad en la pared junto al depósito.'][i-1],categoria:['ELECTRICIDAD','ASCENSOR','PLOMERIA','OTRO','LIMPIEZA','SEGURIDAD','PLOMERIA'][i-1],prioridad:i<3?'ALTA':'MEDIA',estado:['ABIERTA','EN_PROCESO','RESUELTA','ABIERTA','CERRADA','EN_PROCESO','ABIERTA'][i-1],usuarioId:tenantUser,responsableId:admin.id});
   await ensure('historialIncidencia',{id:id('seguimiento',i),incidenciaId:id('incidencia',i),usuarioId:admin.id,estado:['ABIERTA','EN_PROCESO','RESUELTA','ABIERTA','CERRADA','EN_PROCESO','ABIERTA'][i-1],comentario:['Se recibió el aviso para revisión.','Se coordinó la revisión con el técnico.','Se cambió el sello y se comprobó el cierre.','Pendiente de revisión de la cerradura.','Se verificó la limpieza del sector.','Se solicitó ajustar el mecanismo de cierre.','Se revisará el origen de la humedad.'][i-1]});
   await ensure('planMantenimiento',{id:id('plan',i),equipo:['Ascensor','Bomba de agua','Iluminación de pasillos','Portón de acceso','Extintores','Tanque de agua','Cerraduras de áreas comunes'][i-1],descripcion:['Inspección de funcionamiento y puertas','Revisión de presión y conexiones','Revisión de luminarias y conexiones','Ajuste y lubricación del mecanismo','Inspección de vigencia y ubicación','Limpieza y revisión del tanque','Revisión y ajuste de cerraduras'][i-1],frecuenciaDias:[30,60,30,45,90,180,60][i-1],proximaFecha:date(i+2),responsableId:admin.id});
   await ensure('tareaMantenimiento',{id:id('trabajo',i),planId:id('plan',i),fechaProgramada:date(i-3),estado:i<3?'COMPLETADA':'PENDIENTE',completadaEn:i<3?date(-1):null,completadaPor:i<3?admin.id:null,notas:i<3?'Trabajo revisado por administración.':'Coordinar el ingreso del personal encargado.'});
   await ensure('notificacion',{id:id('aviso',i),clave:id('aviso',i),usuarioId:admin.id,tipo:'SISTEMA',titulo:['Comprobante pendiente de revisión','Reserva solicitada','Incidencia registrada','Lectura mensual disponible','Alquiler registrado','Trabajo de mantenimiento pendiente','Consulta de gastos comunes'][i-1],contenido:['Hay un documento adjunto para revisar.','Revise la disponibilidad del ambiente solicitado.','Un residente informó un problema en un espacio común.','Puede consultar las lecturas registradas del mes.','Las fechas de ocupación están disponibles para consulta.','Revise los trabajos programados en el módulo de mantenimiento.','Los servicios del mes están disponibles en Control de expensas.'][i-1],enlace:['/dashboard/admin/finanzas?tab=comprobantes','/dashboard/admin/reservas','/dashboard/admin/operaciones','/dashboard/admin/finanzas?tab=lecturas','/dashboard/admin/alquileres','/dashboard/admin/operaciones','/dashboard/admin/finanzas?tab=gastos'][i-1]});
  }
  await tx.eventoAuditoria.upsert({where:{id:id('carga',1)},update:{},create:{id:id('carga',1),actorId:admin.id,accion:'CARGA_PRESENTACION',entidadId:prefix,detalle:{registrosPorModulo:7,fuente:'Datos de ejemplo solicitados por el usuario',sinOperacionesMonetarias:true}}});
  return {registrosPorModulo:7,periodo:`${month+1}/${year}`};
 },{timeout:120000,maxWait:20000});
 await fs.mkdir('.cache/presentacion',{recursive:true});
 if(password)await fs.writeFile('.cache/presentacion/accesos.txt',`Cuentas creadas para la presentación\nContraseña compartida temporal: ${password}\n\nPropietarios: propietario.c1@correo.invalid hasta propietario.c7@correo.invalid\nInquilinos: inquilino.c1@correo.invalid hasta inquilino.c7@correo.invalid\n`,{flag:'wx'});
 console.log(JSON.stringify(summary));
 const models=['unidad','propietario','inquilino','alquiler','historialPropiedad','areaComun','reserva','visitante','comunicado','lecturaAgua','expensa','gastoComun','comprobanteExpensa','registroPagoExterno','incidencia','planMantenimiento','tareaMantenimiento','notificacion'];
 for(const model of models){const count=await db[model].count({where:{id:{startsWith:prefix}}});if(count!==7)throw Error(`Conteo inesperado en ${model}: ${count}`);}
 console.log('Verificación: 7 registros vinculados por módulo. Cuentas: 14. No se reemplazaron registros anteriores.');
}
try{await main();}catch(e){console.error('Carga detenida:',e.code||e.message);process.exitCode=1;}finally{await db.$disconnect();await pool.end();}

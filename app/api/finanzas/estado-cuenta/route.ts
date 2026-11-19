import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError, apiError, requireRoles } from "@/lib/api";
import { getResidentContext, residentExpenseWhere } from "@/lib/resident-access";
import { serializable } from "@/lib/transaction";
import { audit } from "@/lib/notifications";
import { balanceExpense, PagoExternoSchema, assertPaymentOrigin } from "@/lib/estado-cuenta";
import { storedDate } from "@/lib/dates";
import { toCents } from "@/lib/finanzas";

const headers = { "Cache-Control": "private, no-store" };
export async function GET() {
  try {
    const a = await requireRoles("Admin","Propietario","Inquilino"); if(a.response) return a.response;
    const context = a.user.role === "Admin" ? null : await getResidentContext(prisma,a.user.id);
    const rows = await prisma.expensa.findMany({ where: context ? residentExpenseWhere(context) : {},
      include: { unidad: { select: { numeroNombre:true } }, pagos:true, registrosPagoExterno: { orderBy: [{ fechaPago:"desc" },{ createdAt:"desc" }] } },
      orderBy: [{ anio:"desc" },{ mes:"desc" },{ id:"asc" }], take:10001 });
    if(rows.length > 10000) throw new ApiError(413,"Hay demasiados registros. Solicita a administración un período acotado.");
    return NextResponse.json(rows.map(row => ({ id:row.id, departamento:row.unidad.numeroNombre, mes:row.mes, anio:row.anio,
      fechaVencimiento:row.fechaVencimiento, ...balanceExpense(row),
      pagos: row.registrosPagoExterno.map(p => ({ id:p.id, montoCentavos:p.montoCentavos, fechaPago:p.fechaPago, pagador:p.pagador, referencia:p.referencia,
        createdAt:p.createdAt, anuladoEn:p.anuladoEn, motivoAnulacion:p.motivoAnulacion })),
      pagosAnteriores:row.pagos.filter(p=>p.validado).map(p=>({ id:p.id, montoCentavos:toCents(p.monto), fechaPago:p.fechaPago, referencia:p.comprobanteRef }))
    })),{headers});
  } catch(e) { return apiError(e); }
}
export async function POST(request:Request) {
  try {
    const a = await requireRoles("Admin"); if(a.response) return a.response;
    assertPaymentOrigin(request);
    const data = PagoExternoSchema.parse(await request.json());
    const result = await serializable(async tx => {
      const previous = await tx.registroPagoExterno.findUnique({where:{claveOperacion:data.claveOperacion}});
      if(previous) {
        if(previous.expensaId !== data.expensaId || previous.montoCentavos !== toCents(Number(data.monto)) || previous.pagador !== data.pagador || previous.referencia !== data.referencia || previous.fechaPago.toISOString().slice(0,10) !== data.fechaPago) throw new ApiError(409,"La operación ya fue utilizada con otros datos");
        return previous;
      }
      const expense = await tx.expensa.findUnique({where:{id:data.expensaId},include:{pagos:true,registrosPagoExterno:true}});
      if(!expense) throw new ApiError(404,"No existe la expensa");
      const cents = toCents(Number(data.monto));
      if(cents > balanceExpense(expense).saldoCentavos) throw new ApiError(400,"El importe supera el saldo pendiente de esta expensa");
      const record = await tx.registroPagoExterno.create({data:{expensaId:data.expensaId,montoCentavos:cents,fechaPago:storedDate(data.fechaPago),pagador:data.pagador,referencia:data.referencia,registradoPor:a.user.id,claveOperacion:data.claveOperacion}});
      await audit(tx,a.user.id,"PAGO_EXTERNO_REGISTRADO",record.id,{expensaId:data.expensaId,montoCentavos:cents,fechaPago:data.fechaPago});
      return record;
    });
    return NextResponse.json({id:result.id},{status:201,headers});
  } catch(e) { return apiError(e); }
}
export async function PATCH(request:Request) {
  try {
    const a = await requireRoles("Admin"); if(a.response) return a.response;
    assertPaymentOrigin(request);
    const data = z.object({id:z.string().min(1).max(100),motivo:z.string().trim().min(5).max(500)}).strict().parse(await request.json());
    await serializable(async tx => {
      const record = await tx.registroPagoExterno.findUnique({where:{id:data.id}});
      if(!record) throw new ApiError(404,"No existe el registro");
      if(record.anuladoEn) throw new ApiError(409,"El registro ya fue anulado");
      await tx.registroPagoExterno.update({where:{id:data.id},data:{anuladoEn:new Date(),anuladoPor:a.user.id,motivoAnulacion:data.motivo}});
      await audit(tx,a.user.id,"PAGO_EXTERNO_ANULADO",data.id,{motivo:data.motivo});
    });
    return NextResponse.json({ok:true},{headers});
  } catch(e) { return apiError(e); }
}

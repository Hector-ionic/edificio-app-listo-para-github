import { z } from "zod";
import { isCalendarDate, todayInBolivia } from "@/lib/dates";
import { toCents } from "@/lib/finanzas";
import { ApiError } from "@/lib/api";

export function assertPaymentOrigin(request: Request) {
  if(request.headers.get("origin") !== new URL(request.url).origin || request.headers.get("sec-fetch-site") === "cross-site") throw new ApiError(403,"La solicitud debe realizarse desde este portal");
  if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") throw new ApiError(415,"Envía los datos como JSON");
}

export const PagoExternoSchema = z.object({
  expensaId: z.string().min(1).max(100),
  monto: z.string().regex(/^\d{1,7}(\.\d{1,2})?$/, "Ingresa un importe positivo con hasta dos decimales"),
  fechaPago: z.string().refine(isCalendarDate, "Fecha inválida").refine(v => v <= todayInBolivia(), "La fecha no puede ser futura"),
  pagador: z.string().trim().min(3).max(150),
  referencia: z.string().trim().min(3).max(200),
  claveOperacion: z.string().uuid(),
}).strict().refine(v => toCents(Number(v.monto)) > 0, "El importe debe ser mayor que cero");

export function balanceExpense(expense: { montoTotal: number; fechaVencimiento: Date | string; pagos: { monto: number; validado: boolean }[]; registrosPagoExterno: { montoCentavos: number; anuladoEn: Date | string | null }[] }, today = todayInBolivia()) {
  const totalCentavos = toCents(expense.montoTotal);
  const pagadoCentavos = expense.pagos.filter(p => p.validado).reduce((n,p) => n + toCents(p.monto),0) + expense.registrosPagoExterno.filter(p => !p.anuladoEn).reduce((n,p) => n + p.montoCentavos,0);
  const saldoCentavos = Math.max(0,totalCentavos - pagadoCentavos);
  const vencido = saldoCentavos > 0 && today > todayInBolivia(new Date(expense.fechaVencimiento));
  return { totalCentavos, pagadoCentavos, saldoCentavos, excedenteCentavos: Math.max(0,pagadoCentavos-totalCentavos), vencido,
    estado: saldoCentavos === 0 ? "SALDADO" : pagadoCentavos > 0 ? "PARCIAL" : "PENDIENTE" };
}

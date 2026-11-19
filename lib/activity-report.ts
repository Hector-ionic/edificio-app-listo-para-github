import type { Prisma } from "@prisma/client"
import { z } from "zod"
import { isCalendarDate, storedDate } from "@/lib/dates"
import { PDFDocument, StandardFonts, rgb } from "pdf-lib"

export const ActivityPeriodSchema = z.object({
  fechaDesde: z.string().refine(isCalendarDate), fechaHasta: z.string().refine(isCalendarDate),
}).refine(value => value.fechaDesde <= value.fechaHasta, "La fecha final debe ser posterior o igual a la inicial")
export function activityBounds(from: string, to: string) {
  ActivityPeriodSchema.parse({ fechaDesde: from, fechaHasta: to })
  const end = storedDate(to); end.setUTCDate(end.getUTCDate() + 1)
  // Fechas civiles guardadas a medianoche UTC; los eventos horarios se consultan en Bolivia (UTC-4).
  return { calendar: { gte: storedDate(from), lt: end }, instant: { gte: new Date(`${from}T00:00:00-04:00`), lt: new Date(end.getTime() + 4 * 3600000) } }
}
export async function activityReport(db: Prisma.TransactionClient, fechaDesde: string, fechaHasta: string) {
  const range = activityBounds(fechaDesde, fechaHasta)
  const [visitas, ingresos, reservas, incidencias, comprobantes, expensas] = await Promise.all([
    db.visitante.count({ where: { fechaVisita: range.calendar } }),
    db.visitante.count({ where: { horaEntrada: range.instant } }),
    db.reserva.count({ where: { fecha: range.calendar } }),
    db.incidencia.count({ where: { createdAt: range.instant } }),
    db.comprobanteExpensa.count({ where: { createdAt: range.instant } }),
    db.expensa.aggregate({ where: { fechaEmision: range.instant }, _count: { id: true }, _sum: { montoTotal: true } }),
  ])
  return { fechaDesde, fechaHasta, indicadores: [
    { concepto: "Visitas programadas para el período", valor: String(visitas) },
    { concepto: "Ingresos de visitantes registrados", valor: String(ingresos) },
    { concepto: "Reservas para el período (todos los estados)", valor: String(reservas) },
    { concepto: "Incidencias registradas", valor: String(incidencias) },
    { concepto: "Comprobantes recibidos", valor: String(comprobantes) },
    { concepto: "Cálculos de expensas emitidos", valor: String(expensas._count.id) },
    { concepto: "Importe de expensas emitidas (Bs)", valor: (expensas._sum.montoTotal ?? 0).toFixed(2) },
  ], nota: "Las expensas corresponden al importe completo de los cálculos emitidos en este período. No representan un consumo diario ni dinero cobrado. Los comprobantes son documentos recibidos; el pago se realiza fuera del sistema." }
}
export async function activityPdf(report: Awaited<ReturnType<typeof activityReport>>) {
  const doc = await PDFDocument.create(), page = doc.addPage()
  page.setSize(595.28, 841.89)
  const normal = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold)
  page.drawRectangle({ x: 0, y: 825, width: 595.28, height: 17, color: rgb(.08, .35, .4) })
  page.drawText("Reporte de actividad administrativa", { x: 40, y: 780, font: bold, size: 18 })
  page.drawText(`Desde ${report.fechaDesde} hasta ${report.fechaHasta}`, { x: 40, y: 752, font: normal, size: 11 })
  report.indicadores.forEach((row, index) => { const y = 700 - index * 42; page.drawText(row.concepto, { x: 40, y, font: normal, size: 11 }); page.drawText(row.valor, { x: 470, y, font: bold, size: 11 }) })
  const words = report.nota.split(" "); let line = "", y = 355
  for (const word of words) { const next = line ? `${line} ${word}` : word; if (normal.widthOfTextAtSize(next, 10) > 510) { page.drawText(line, { x: 40, y, font: normal, size: 10 }); y -= 15; line = word } else line = next }
  if (line) page.drawText(line, { x: 40, y, font: normal, size: 10 })
  page.drawText("1 / 1", { x: 280, y: 35, font: normal, size: 9 })
  return doc.save()
}

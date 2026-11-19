import { isCalendarDate, storedDate, todayInBolivia } from "@/lib/dates"

export const REPORT_PERIODS = { DIA: "Diario", SEMANA: "Semanal", MES: "Mensual", ANIO: "Anual", PERSONALIZADO: "Rango personalizado" } as const
export type ReportPeriod = keyof typeof REPORT_PERIODS

export function reportPeriodRange(period: Exclude<ReportPeriod, "PERSONALIZADO">, reference = todayInBolivia()) {
  if (!isCalendarDate(reference)) throw new RangeError("Selecciona una fecha válida")
  const day = storedDate(reference)
  let start = new Date(day), end = new Date(day)
  if (period === "SEMANA") {
    start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7)
    end = new Date(start); end.setUTCDate(end.getUTCDate() + 6)
  } else if (period === "MES") {
    start = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1))
    end = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0))
  } else if (period === "ANIO") {
    start = new Date(Date.UTC(day.getUTCFullYear(), 0, 1)); end = new Date(Date.UTC(day.getUTCFullYear(), 11, 31))
  }
  return { fechaDesde: start.toISOString().slice(0, 10), fechaHasta: end.toISOString().slice(0, 10) }
}

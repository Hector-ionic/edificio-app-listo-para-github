import { dateKey, storedDate, todayInBolivia } from "@/lib/dates"

export type RentalPeriod = { fechaInicio: Date | string; fechaFin: Date | string | null }

/** La fecha de salida es exclusiva: ese día puede ingresar el siguiente ocupante. */
export function rentalContains(period: RentalPeriod, day: Date | string): boolean {
  const target = dateKey(day)
  return dateKey(period.fechaInicio) <= target && (!period.fechaFin || target < dateKey(period.fechaFin))
}

export function rentalPeriodsOverlap(a: RentalPeriod, b: RentalPeriod): boolean {
  return (!a.fechaFin || dateKey(b.fechaInicio) < dateKey(a.fechaFin)) &&
    (!b.fechaFin || dateKey(a.fechaInicio) < dateKey(b.fechaFin))
}

export function currentRentalWhere(now = new Date()) {
  const today = storedDate(todayInBolivia(now))
  return { fechaInicio: { lte: today }, OR: [{ fechaFin: null }, { fechaFin: { gt: today } }] }
}

export function periodOverlapsMonth(period: RentalPeriod, mes: number, anio: number): boolean {
  const start = new Date(Date.UTC(anio, mes - 1, 1))
  const end = new Date(Date.UTC(anio, mes, 1))
  return rentalPeriodsOverlap(period, { fechaInicio: start, fechaFin: end })
}

export function currentOccupancy<T extends "ALQUILADO" | "HABITADO_PROPIETARIO" | "DESOCUPADO">(estado: T, hasCurrentRental: boolean, rentalCount: number): T | "ALQUILADO" | "DESOCUPADO" {
  return hasCurrentRental ? "ALQUILADO" : estado === "ALQUILADO" && rentalCount > 0 ? "DESOCUPADO" : estado
}

/** Las fechas de visita/reserva se guardan a medianoche UTC como fechas de calendario. */
export function dateKey(value: string | Date): string {
  return (value instanceof Date ? value.toISOString() : value).slice(0, 10)
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function todayInBolivia(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "America/La_Paz", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now)
  const part = (type: string) => parts.find(p => p.type === type)?.value
  return `${part("year")}-${part("month")}-${part("day")}`
}

export function calendarDate(value: string | Date): Date {
  return new Date(`${dateKey(value)}T12:00:00`)
}

export function storedDate(value: string): Date {
  if (!isCalendarDate(value)) throw new RangeError("Fecha inválida")
  return new Date(`${value}T00:00:00.000Z`)
}

export function visitStatus(visit: { fechaVisita: string | Date; estado: string; horaDesde?: string; horaHasta?: string }, now = new Date()) {
  const day = dateKey(visit.fechaVisita)
  const today = todayInBolivia(now)
  if (visit.estado === "CANCELADA") return { valid: false, message: "Esta visita fue cancelada." }
  if (visit.estado === "FINALIZADA") return { valid: false, message: "Esta visita ya finalizó." }
  if (visit.estado === "EN_CURSO") return { valid: false, message: "El ingreso ya fue registrado. Este QR no permite otra entrada." }
  if (day < today) return { valid: false, message: "La autorización de esta visita ha expirado." }
  if (day > today) return { valid: false, message: "La autorización corresponde a una fecha futura." }
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: "America/La_Paz", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now)
  if (time < (visit.horaDesde ?? "00:00") || time > (visit.horaHasta ?? "23:59")) return { valid: false, message: "La visita está fuera del horario autorizado." }
  return { valid: visit.estado === "PROGRAMADA", message: "Autorización vigente para hoy." }
}

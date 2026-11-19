import type { Prisma } from "@prisma/client"
import { z } from "zod"
import { ApiError } from "@/lib/api"
import { dateKey, isCalendarDate, storedDate, todayInBolivia } from "@/lib/dates"
import { rentalScope, type RentalReader } from "@/lib/rental-access"
import { rentalPeriodsOverlap } from "@/lib/rental-period"
import { csvCell } from "@/lib/automation-policy"

const date = z.string().refine(isCalendarDate, "Ingresa una fecha válida")
export const RentalFiltersSchema = z.object({
  estado: z.enum(["VIGENTE", "PROGRAMADO", "FINALIZADO"]).optional(),
  busqueda: z.string().trim().max(150).optional(),
  unidadId: z.string().max(100).optional(),
  copropietarioId: z.string().max(100).optional(),
  fechaDesde: date.optional(), fechaHasta: date.optional(),
}).refine(value => !value.fechaDesde || !value.fechaHasta || value.fechaDesde <= value.fechaHasta, {
  message: "La fecha final de consulta debe ser posterior o igual a la inicial", path: ["fechaHasta"],
})
export type RentalFilters = z.infer<typeof RentalFiltersSchema>
export type RentalStatus = "VIGENTE" | "PROGRAMADO" | "FINALIZADO"
export type RentalReportRow = {
  id: string; unidadId: string; unidad: { id: string; numeroNombre: string }
  inquilino: { id: string; nombres: string; apellidos: string }
  copropietarios: { id: string; nombres: string; apellidos: string }[]
  fechaInicio: string; fechaFin: string | null; estado: RentalStatus
  duracionDias: number | null; duracionTranscurridaDias: number
  cantidadHabitantes: number; responsableExpensas: string; acuerdoExpensas: string | null
}
export type RentalReport = {
  fechaCorte: string; filtros: RentalFilters
  resumen: { totalAlquileres: number; vigentes: number; programados: number; finalizados: number; unidades: number; copropietarios: number }
  alquileres: RentalReportRow[]
  opciones: { unidades: { id: string; numeroNombre: string }[]; copropietarios: { id: string; nombres: string; apellidos: string }[] }
}

export function rentalStatus(period: { fechaInicio: Date | string; fechaFin: Date | string | null }, cutoff: string): RentalStatus {
  if (dateKey(period.fechaInicio) > cutoff) return "PROGRAMADO"
  return period.fechaFin && dateKey(period.fechaFin) <= cutoff ? "FINALIZADO" : "VIGENTE"
}
export function rentalDuration(period: { fechaInicio: Date | string; fechaFin: Date | string | null }, cutoff: string) {
  const start = storedDate(dateKey(period.fechaInicio)).getTime()
  const end = period.fechaFin ? storedDate(dateKey(period.fechaFin)).getTime() : null
  return { duracionDias: end === null ? null : Math.max(0, Math.round((end - start) / 86400000)),
    duracionTranscurridaDias: Math.max(0, Math.round((Math.min(end ?? Infinity, storedDate(cutoff).getTime()) - start) / 86400000)) }
}

export function rentalReportWhere(user: RentalReader, filters: RentalFilters, cutoff: string): Prisma.AlquilerWhereInput {
  const conditions: Prisma.AlquilerWhereInput[] = [rentalScope(user)]
  if (filters.unidadId) conditions.push({ unidadId: filters.unidadId })
  if (filters.copropietarioId) conditions.push({ unidad: { propietarios: { some: { propietarioId: filters.copropietarioId } } } })
  const day = storedDate(cutoff)
  if (filters.estado === "VIGENTE") conditions.push({ fechaInicio: { lte: day }, OR: [{ fechaFin: null }, { fechaFin: { gt: day } }] })
  if (filters.estado === "PROGRAMADO") conditions.push({ fechaInicio: { gt: day } })
  if (filters.estado === "FINALIZADO") conditions.push({ fechaFin: { lte: day } })
  // El rango de consulta es inclusivo; la salida del contrato sigue siendo exclusiva.
  if (filters.fechaHasta) conditions.push({ fechaInicio: { lte: storedDate(filters.fechaHasta) } })
  if (filters.fechaDesde) conditions.push({ OR: [{ fechaFin: null }, { fechaFin: { gt: storedDate(filters.fechaDesde) } }] })
  if (filters.busqueda) {
    const contains = { contains: filters.busqueda, mode: "insensitive" as const }
    conditions.push({ OR: [
      { unidad: { numeroNombre: contains } }, { inquilino: { nombres: contains } }, { inquilino: { apellidos: contains } },
      { unidad: { propietarios: { some: { propietario: { OR: [{ nombres: contains }, { apellidos: contains }] } } } } },
    ] })
  }
  return { AND: conditions }
}

export async function rentalReportData(db: Prisma.TransactionClient, user: RentalReader, params: URLSearchParams, now = new Date()): Promise<RentalReport> {
  const fields = ["estado", "busqueda", "unidadId", "copropietarioId", "fechaDesde", "fechaHasta"]
  const filtros = RentalFiltersSchema.parse(Object.fromEntries(fields.map(key => [key, params.get(key) || undefined])))
  const fechaCorte = todayInBolivia(now)
  const name = { id: true, nombres: true, apellidos: true } as const
  const alquileres = await db.alquiler.findMany({
    where: rentalReportWhere(user, filtros, fechaCorte), orderBy: [{ fechaInicio: "desc" }, { id: "asc" }], take: 10001,
    select: { id: true, unidadId: true, fechaInicio: true, fechaFin: true, cantidadHabitantes: true, responsableExpensas: true, acuerdoExpensas: true,
      inquilino: { select: name }, unidad: { select: { id: true, numeroNombre: true, historialPropiedad: { select: { fechaDesde: true, fechaHasta: true, propietario: { select: name } } }, propietarios: { select: { propietario: { select: name } } } } } },
  })
  if (alquileres.length > 10000) throw new ApiError(413, "Hay demasiados alquileres para un reporte. Acota las fechas o selecciona un departamento.")
  const unitScope: Prisma.UnidadWhereInput = user.role === "Admin" ? {} : user.role === "Propietario"
    ? { propietarios: { some: { propietarioId: user.propietarioId!, vigente: true } } }
    : { alquileres: { some: { inquilinoId: user.inquilinoId! } } }
  const units = await db.unidad.findMany({ where: { AND: [unitScope, { tipoUnidad: { not: "AREA_COMUN" } }] }, orderBy: { numeroNombre: "asc" },
    select: { id: true, numeroNombre: true, propietarios: { where: { vigente: true }, select: { propietario: { select: name } } } } })
  const rows: RentalReportRow[] = alquileres.map(rental => ({
    id: rental.id, unidadId: rental.unidadId, unidad: { id: rental.unidad.id, numeroNombre: rental.unidad.numeroNombre },
    inquilino: rental.inquilino, copropietarios: [...new Map(rental.unidad.historialPropiedad.filter(history => rentalPeriodsOverlap(rental, { fechaInicio: history.fechaDesde, fechaFin: history.fechaHasta })).map(history => [history.propietario.id, history.propietario])).values()],
    fechaInicio: dateKey(rental.fechaInicio), fechaFin: rental.fechaFin ? dateKey(rental.fechaFin) : null,
    estado: rentalStatus(rental, fechaCorte), ...rentalDuration(rental, fechaCorte), cantidadHabitantes: rental.cantidadHabitantes,
    responsableExpensas: rental.responsableExpensas, acuerdoExpensas: rental.acuerdoExpensas,
  })).filter(row => {
    if (user.role === "Propietario" && !row.copropietarios.some(owner => owner.id === user.propietarioId)) return false
    if (filtros.copropietarioId && !row.copropietarios.some(owner => owner.id === filtros.copropietarioId)) return false
    if (!filtros.busqueda) return true
    const text = `${row.unidad.numeroNombre} ${row.inquilino.nombres} ${row.inquilino.apellidos} ${row.copropietarios.map(owner => `${owner.nombres} ${owner.apellidos}`).join(" ")}`
    return text.toLocaleLowerCase("es").includes(filtros.busqueda.toLocaleLowerCase("es"))
  })
  const owners = [...new Map(units.flatMap(unit => unit.propietarios.map(link => [link.propietario.id, link.propietario] as const))).values()]
    .sort((a, b) => `${a.apellidos} ${a.nombres}`.localeCompare(`${b.apellidos} ${b.nombres}`, "es"))
  return { fechaCorte, filtros, alquileres: rows,
    resumen: { totalAlquileres: rows.length, vigentes: rows.filter(row => row.estado === "VIGENTE").length,
      programados: rows.filter(row => row.estado === "PROGRAMADO").length, finalizados: rows.filter(row => row.estado === "FINALIZADO").length,
      unidades: new Set(rows.map(row => row.unidadId)).size, copropietarios: new Set(rows.flatMap(row => row.copropietarios.map(owner => owner.id))).size },
    opciones: { unidades: units.map(unit => ({ id: unit.id, numeroNombre: unit.numeroNombre })), copropietarios: owners },
  }
}

export function rentalReportCsv(report: RentalReport): string {
  const rows: unknown[][] = [
    ["Reporte de alquileres", "Fecha de corte", report.fechaCorte],
    ["Criterio", "Salida exclusiva; duración pactada entre ingreso y salida; transcurrida hasta el corte o salida si anterior."],
    ["Filtros", JSON.stringify(report.filtros)],
    ["Copropietarios", "Departamento", "Inquilino", "Ingreso", "Salida exclusiva", "Días pactados", "Días transcurridos al corte", "Estado"],
    ...report.alquileres.map(row => [row.copropietarios.map(owner => `${owner.nombres} ${owner.apellidos}`).join("; "), row.unidad.numeroNombre,
      `${row.inquilino.nombres} ${row.inquilino.apellidos}`, row.fechaInicio, row.fechaFin ?? "Sin salida registrada", row.duracionDias ?? "Sin plazo definido", row.duracionTranscurridaDias, row.estado]),
  ]
  return "\uFEFF" + rows.map(row => row.map(value => {
    // Protege también fórmulas precedidas por espacios/saltos de línea al abrir en una hoja de cálculo.
    const text = String(value ?? "")
    return csvCell(/^\s*[=+\-@]|^[\t\r\n]/.test(text) ? "'" + text : text)
  }).join(",")).join("\r\n")
}

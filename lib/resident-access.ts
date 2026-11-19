import type { Prisma } from "@prisma/client"
import { ApiError } from "@/lib/api"
import { normalizeRole } from "@/lib/roles"
import { currentRentalWhere, rentalContains } from "@/lib/rental-period"

type Database = Prisma.TransactionClient
export type ResidentUnit = {
  unidadId: string
  alquilerId?: string
  fechaInicio?: Date
  fechaFin?: Date | null
  responsableExpensas?: string
}
export type ResidentContext = {
  usuarioId: string
  role: "Propietario" | "Inquilino"
  propietarioId?: string
  inquilinoId?: string
  units: ResidentUnit[]
}

export async function getResidentContext(db: Database, userId: string, now = new Date()): Promise<ResidentContext> {
  const account = await db.usuario.findUnique({ where: { id: userId }, include: { rol: true } })
  if (!account?.activo) throw new ApiError(401, "La cuenta no está activa")
  const role = normalizeRole(account.rol.nombre)
  if (role === "Propietario") {
    const units = account.propietarioId
      ? await db.propietarioUnidad.findMany({ where: { propietarioId: account.propietarioId, vigente: true }, select: { unidadId: true } }) : []
    return { usuarioId: userId, role, propietarioId: account.propietarioId ?? undefined, units }
  }
  if (role === "Inquilino" && account.inquilinoId) {
    const tenant = await db.inquilino.findUnique({ where: { id: account.inquilinoId }, select: { activo: true } })
    if (!tenant?.activo) throw new ApiError(403, "El registro del inquilino está inactivo")
    const rentals = await db.alquiler.findMany({
      where: { inquilinoId: account.inquilinoId, ...currentRentalWhere(now) },
      select: { id: true, unidadId: true, fechaInicio: true, fechaFin: true, responsableExpensas: true },
    })
    return { usuarioId: userId, role, inquilinoId: account.inquilinoId,
      units: rentals.map(r => ({ ...r, alquilerId: r.id })) }
  }
  throw new ApiError(403, "Esta cuenta no tiene un residente vinculado")
}

export function assertResidentUnit(context: ResidentContext, unidadId: string, day?: string): ResidentUnit {
  const unit = context.units.find(u => u.unidadId === unidadId)
  if (!unit) throw new ApiError(403, "No tienes acceso vigente a este departamento")
  if (context.role === "Inquilino" && day && unit.fechaInicio && !rentalContains({ fechaInicio: unit.fechaInicio, fechaFin: unit.fechaFin ?? null }, day)) {
    throw new ApiError(400, "La fecha debe estar dentro del período de alquiler")
  }
  return unit
}

export function residentRecordWhere(context: ResidentContext): Prisma.ReservaWhereInput & Prisma.VisitanteWhereInput {
  if (context.role === "Inquilino") return {
    usuarioId: context.usuarioId,
    OR: context.units.map(u => ({ unidadId: u.unidadId, alquilerId: u.alquilerId })),
  }
  return { OR: [
    { usuarioId: context.usuarioId, unidadId: { in: context.units.map(u => u.unidadId) } },
    { usuarioId: null, alquilerId: null, unidadId: { in: context.units.map(u => u.unidadId) } },
  ] }
}

/** Limita el historial mensual al alquiler vigente; los comprobantes se filtran además por autor. */
export function residentExpenseWhere(context: ResidentContext): Prisma.ExpensaWhereInput {
  if (context.role === "Propietario") return { unidadId: { in: context.units.map(u => u.unidadId) } }
  return { OR: context.units.map(u => {
    const start = u.fechaInicio!
    const startYear = start.getUTCFullYear(), startMonth = start.getUTCMonth() + 1
    const conditions: Prisma.ExpensaWhereInput[] = [{ OR: [
      { anio: { gt: startYear } }, { anio: startYear, mes: { gte: startMonth } },
    ] }]
    if (u.fechaFin) {
      const finalMonth = new Date(u.fechaFin.getTime() - 86400000)
      conditions.push({ OR: [
        { anio: { lt: finalMonth.getUTCFullYear() } },
        { anio: finalMonth.getUTCFullYear(), mes: { lte: finalMonth.getUTCMonth() + 1 } },
      ] })
    }
    return { unidadId: u.unidadId, AND: conditions }
  }) }
}

export async function residentUserIds(db: Database, unidadId: string, now = new Date()): Promise<string[]> {
  const users = await db.usuario.findMany({
    where: { activo: true, OR: [
      { propietario: { activo: true, unidades: { some: { unidadId, vigente: true } } } },
      { inquilino: { activo: true, alquileres: { some: { unidadId, ...currentRentalWhere(now) } } } },
    ] }, select: { id: true },
  })
  return users.map(u => u.id)
}

export function residentPortal(role: string) { return role.toLowerCase() === "inquilino" ? "/dashboard/inquilino" : "/dashboard/propietario" }

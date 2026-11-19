import type { Prisma } from "@prisma/client"
import { ApiError } from "@/lib/api"
import { rentalPeriodsOverlap, currentRentalWhere } from "@/lib/rental-period"

export async function validateRentalPeriod(db: Prisma.TransactionClient, unitId: string, period: { fechaInicio: Date; fechaFin: Date | null }, excludeId?: string) {
  if (period.fechaFin && period.fechaFin <= period.fechaInicio) throw new ApiError(400, "La salida debe ser posterior al ingreso")
  const rentals = await db.alquiler.findMany({ where: { unidadId: unitId, ...(excludeId ? { id: { not: excludeId } } : {}) }, select: { id: true, fechaInicio: true, fechaFin: true } })
  if (rentals.some(r => rentalPeriodsOverlap(period, r))) throw new ApiError(409, "El departamento ya tiene un alquiler que coincide con esas fechas. Registra su salida antes de asignar otro inquilino.")
}

export async function syncRentalUnit(db: Prisma.TransactionClient, unidadId: string) {
  const current = await db.alquiler.findFirst({ where: { unidadId, ...currentRentalWhere() }, select: { id: true } })
  const unit = await db.unidad.findUnique({ where: { id: unidadId }, select: { estado: true } })
  if (current) await db.unidad.update({ where: { id: unidadId }, data: { estado: "ALQUILADO" } })
  else if (unit?.estado === "ALQUILADO") await db.unidad.update({ where: { id: unidadId }, data: { estado: "DESOCUPADO" } })
}

export async function cancelDepartingAuthorizations(db: Prisma.TransactionClient, alquilerId: string, fechaFin: Date | null) {
  if (!fechaFin) return
  await db.visitante.updateMany({ where: { alquilerId, estado: "PROGRAMADA", fechaVisita: { gte: fechaFin } }, data: { estado: "CANCELADA" } })
  await db.reserva.updateMany({ where: { alquilerId, estado: { in: ["PENDIENTE", "APROBADA"] }, fecha: { gte: fechaFin } }, data: { estado: "CANCELADA" } })
}

export async function lockRentalUnit(db: Prisma.TransactionClient, unidadId: string) {
  await db.$queryRaw<Array<{ id: string }>>`SELECT id FROM "unidades" WHERE id = ${unidadId} FOR UPDATE`
}

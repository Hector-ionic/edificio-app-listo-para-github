import type { Prisma } from "@prisma/client"
import { z } from "zod"
import { ApiError } from "@/lib/api"
import { storedDate, dateKey, isCalendarDate, todayInBolivia } from "@/lib/dates"
import { lockRentalUnit } from "@/lib/alquileres"
import { audit } from "@/lib/notifications"

const calendar = z.string().refine(isCalendarDate, "Selecciona una fecha válida").refine(v => v <= todayInBolivia(), "No puede registrarse una baja o transferencia futura")
export const BajaSchema = z.object({ fecha: calendar, motivo: z.string().trim().min(3, "Indica el motivo").max(500) }).strict()
export const TransferenciaSchema = z.object({ vendedorId: z.string().min(1), compradorId: z.string().min(1), fecha: calendar, motivo: z.string().trim().min(3).max(500) }).strict()
  .refine(v => v.vendedorId !== v.compradorId, "El comprador y el vendedor deben ser diferentes")

export async function assignOwnership(db: Prisma.TransactionClient, owner: string, data: { unidadId: string; cantidadHabitantes: number; fechaAdquisicion: string }) {
  await lockRentalUnit(db, data.unidadId)
  const existing = await db.propietarioUnidad.findUnique({ where: { propietarioId_unidadId: { propietarioId: owner, unidadId: data.unidadId } } })
  const start = storedDate(data.fechaAdquisicion)
  if (existing?.vigente) {
    if (dateKey(existing.fechaAdquisicion) !== data.fechaAdquisicion) throw new ApiError(409, "La fecha de adquisición tiene historial. Registra el cambio de propiedad en Historial de propiedad")
    return db.propietarioUnidad.update({ where: { id: existing.id }, data: { cantidadHabitantes: data.cantidadHabitantes } })
  }
  if (existing?.fechaBaja && start < existing.fechaBaja) throw new ApiError(409, "La nueva adquisición no puede empezar antes de la baja anterior")
  const link = await db.propietarioUnidad.upsert({ where: { propietarioId_unidadId: { propietarioId: owner, unidadId: data.unidadId } },
    create: { ...data, propietarioId: owner, fechaAdquisicion: start }, update: { vigente: true, fechaBaja: null, fechaAdquisicion: start, cantidadHabitantes: data.cantidadHabitantes } })
  await db.historialPropiedad.create({ data: { propietarioId: owner, unidadId: data.unidadId, fechaDesde: start, motivo: "Adquisición registrada" } })
  return link
}

export async function closeOwnership(db: Prisma.TransactionClient, owner: string, unit: string, end: Date, reason: string) {
  await lockRentalUnit(db, unit)
  const current = await db.propietarioUnidad.findUnique({ where: { propietarioId_unidadId: { propietarioId: owner, unidadId: unit } } })
  if (!current?.vigente) throw new ApiError(409, "El propietario no tiene una relación vigente con ese departamento")
  if (dateKey(end) < dateKey(current.fechaAdquisicion)) throw new ApiError(400, "La baja no puede ser anterior a la adquisición")
  await db.historialPropiedad.updateMany({ where: { propietarioId: owner, unidadId: unit, fechaHasta: null }, data: { fechaHasta: end, motivo: reason } })
  await db.propietarioUnidad.update({ where: { id: current.id }, data: { vigente: false, fechaBaja: end } })
}

export async function transferOwnership(db: Prisma.TransactionClient, unit: string, input: z.infer<typeof TransferenciaSchema>, actorId: string) {
  const buyer = await db.propietario.findUnique({ where: { id: input.compradorId }, select: { activo: true } })
  if (!buyer?.activo) throw new ApiError(400, "Selecciona un comprador activo")
  const end = storedDate(input.fecha)
  await closeOwnership(db, input.vendedorId, unit, end, input.motivo)
  const buyerLink = await db.propietarioUnidad.findUnique({ where: { propietarioId_unidadId: { propietarioId: input.compradorId, unidadId: unit } } })
  if (buyerLink?.vigente) throw new ApiError(409, "El comprador ya es copropietario vigente. Revisa el acuerdo antes de transferir")
  await assignOwnership(db, input.compradorId, { unidadId: unit, cantidadHabitantes: 0, fechaAdquisicion: input.fecha })
  // La venta no termina un alquiler existente ni cambia al ocupante.
  await audit(db, actorId, "PROPIEDAD_TRANSFERIDA", unit, { ...input })
  return { unidadId: unit, propietarioAnterior: input.vendedorId, propietarioNuevo: input.compradorId, fecha: input.fecha, historialConservado: true }
}

export async function deactivateOwner(db: Prisma.TransactionClient, id: string, input: z.infer<typeof BajaSchema>, actorId: string) {
  const owner = await db.propietario.findUnique({ where: { id }, include: { unidades: { where: { vigente: true }, orderBy: { unidadId: "asc" } } } })
  if (!owner) throw new ApiError(404, "Propietario no encontrado")
  if (!owner.activo) throw new ApiError(409, "Este propietario ya está dado de baja")
  for (const link of owner.unidades) await closeOwnership(db, id, link.unidadId, storedDate(input.fecha), input.motivo)
  await db.propietario.update({ where: { id }, data: { activo: false, fechaBaja: storedDate(input.fecha), motivoBaja: input.motivo } })
  await db.usuario.updateMany({ where: { propietarioId: id }, data: { activo: false } })
  await audit(db, actorId, "PROPIETARIO_DADO_DE_BAJA", id, input)
  return { id, activo: false, historialConservado: true }
}

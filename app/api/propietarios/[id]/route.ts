import { NextResponse } from "next/server"
import { requireRoles, apiError, ApiError } from "@/lib/api"
import { prisma } from "@/lib/prisma"
import { PropietarioUpdateSchema } from "@/types/propietario"
import { assignOwnership, closeOwnership } from "@/lib/ownership"
import { storedDate, todayInBolivia } from "@/lib/dates"
import { serializable } from "@/lib/transaction"
import { audit } from "@/lib/notifications"
import { assertRentalWriteOrigin } from "@/lib/rental-access"
const includeUnits = { unidades: { where: { vigente: true }, include: { unidad: { select: { id: true, numeroNombre: true, bloque: true, piso: true, tipoUnidad: true } } } } }
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireRoles("Admin"); if (access.response) return access.response
    const { id } = await params
    const owner = await prisma.propietario.findUnique({ where: { id }, include: includeUnits })
    if (!owner) throw new ApiError(404, "Propietario no encontrado")
    return NextResponse.json(owner, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) { return apiError(error) }
}
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireRoles("Admin"); if (access.response) return access.response
    assertRentalWriteOrigin(request)
    const { id } = await params, { unidades, email, ...person } = PropietarioUpdateSchema.parse(await request.json())
    const owner = await serializable(async tx => {
      const current = await tx.propietario.findUnique({ where: { id }, include: { unidades: { where: { vigente: true } } } })
      if (!current) throw new ApiError(404, "Propietario no encontrado")
      if (!current.activo) throw new ApiError(409, "Este propietario está dado de baja. Su historial sigue disponible")
      if (unidades) {
        const target = new Set(unidades.map(u => u.unidadId))
        for (const old of [...current.unidades].sort((a,b) => a.unidadId.localeCompare(b.unidadId))) {
          if (!target.has(old.unidadId)) await closeOwnership(tx, id, old.unidadId, storedDate(todayInBolivia()), "Fin de asignación registrado por administración")
        }
        for (const unit of [...unidades].sort((a,b) => a.unidadId.localeCompare(b.unidadId))) await assignOwnership(tx, id, unit)
      }
      const result = await tx.propietario.update({ where: { id }, data: { ...person, ...(email !== undefined ? { email: email || null } : {}) }, include: includeUnits })
      await tx.usuario.updateMany({ where: { propietarioId: id }, data: { nombres: person.nombres, apellidos: person.apellidos, ...(email ? { email } : {}) } })
      await audit(tx, access.user.id, "PROPIETARIO_ACTUALIZADO", id, { historialConservado: true })
      return result
    })
    return NextResponse.json(owner, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) { return apiError(error) }
}
export async function DELETE() {
  const access = await requireRoles("Admin"); if (access.response) return access.response
  return NextResponse.json({ error: "Los propietarios no se borran. Utiliza Dar de baja para conservar el historial" }, { status: 405 })
}

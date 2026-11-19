import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireRoles, apiError, ApiError } from "@/lib/api"
import { serializable } from "@/lib/transaction"
import { validateReservation } from "@/lib/reservas"
import { dateKey, storedDate } from "@/lib/dates"
import { ReservaSchema, ReservaUpdateSchema } from "@/types/reserva"
import { notifyUsers, ownerIds } from "@/lib/notifications"
import { rentalContains } from "@/lib/rental-period"

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response
    const { id } = await params
    const changes = ReservaUpdateSchema.parse(await request.json())
    const reserva = await serializable(async tx => {
      const current = await tx.reserva.findUnique({ where: { id }, include: { alquiler: { include: { inquilino: { select: { activo: true } } } } } })
      if (!current) throw new ApiError(404, "Reserva no encontrada")
      const data = ReservaSchema.parse({ ...current, fecha: dateKey(current.fecha), ...changes })
      if (current.alquilerId && data.estado !== "CANCELADA" && data.estado !== "RECHAZADA" && (!current.alquiler?.inquilino.activo || !rentalContains(current.alquiler, data.fecha))) {
        throw new ApiError(409, "La fecha de reserva está fuera del alquiler que la solicitó")
      }
      await validateReservation(tx, data, id)
      const updated=await tx.reserva.update({ where: { id }, data: { ...data, fecha: storedDate(data.fecha) }, include: { areaComun: true, unidad: true } })
      if(current.estado!==updated.estado)await notifyUsers(tx,current.usuarioId ? [current.usuarioId] : await ownerIds(tx,updated.unidadId),"reserva-estado:"+id+":"+updated.updatedAt.toISOString(),"Estado de reserva actualizado",updated.areaComun.nombre+": "+updated.estado,"/dashboard/propietario/reservas","RESERVA")
      return updated
    })
    return NextResponse.json(reserva)
  } catch (error) { return apiError(error) }
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response
    const { id } = await params
    await prisma.reserva.delete({ where: { id } })
    return new NextResponse(null, { status: 204 })
  } catch (error) { return apiError(error) }
}

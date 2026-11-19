import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireRoles, apiError, ApiError } from "@/lib/api"
import { serializable } from "@/lib/transaction"
import { visitStatus } from "@/lib/dates"
import { EstadoVisitaSchema } from "@/types/visitante"
import { DEFAULT_AUTOMATION } from "@/types/automatizacion"
import { notifyUsers, ownerIds } from "@/lib/notifications"
import { rentalContains } from "@/lib/rental-period"
import { todayInBolivia } from "@/lib/dates"

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireRoles("Admin", "Guardia")
    if (access.response) return access.response
    const { id } = await params
    const visit = await prisma.visitante.findUnique({ where: { id }, include: { unidad: true } })
    if (!visit) throw new ApiError(404, "Visitante no encontrado")
    return NextResponse.json(visit)
  } catch (error) { return apiError(error) }
}
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireRoles("Admin", "Guardia")
    if (access.response) return access.response
    const { id } = await params
    const { estado } = EstadoVisitaSchema.parse(await request.json())
    const visit = await serializable(async tx => {
      const current = await tx.visitante.findUnique({ where: { id }, include: { unidad: true, alquiler: { include: { inquilino: { select: { activo: true } } } } } })
      if (!current) throw new ApiError(404, "Visitante no encontrado")
      if (current.estado === estado) return current
      if (estado === "EN_CURSO") {
        if (current.alquilerId && (!current.alquiler?.inquilino.activo || !rentalContains(current.alquiler, todayInBolivia()) || !rentalContains(current.alquiler, current.fechaVisita))) {
          throw new ApiError(409, "El alquiler que autorizó esta visita ya no está vigente")
        }
        const status = visitStatus(current)
        if (current.estado !== "PROGRAMADA" || !status.valid) throw new ApiError(409, status.message)
      } else if (estado === "FINALIZADA" && current.estado !== "EN_CURSO") {
        throw new ApiError(409, "Solo se puede registrar la salida de una visita en curso")
      } else if (estado === "CANCELADA" && current.estado !== "PROGRAMADA") {
        throw new ApiError(409, "Solo se pueden cancelar visitas programadas")
      }
      const updated = await tx.visitante.update({ where: { id }, data: {
        estado, ...(estado === "EN_CURSO" ? { horaEntrada: new Date() } : {}),
        ...(estado === "FINALIZADA" ? { horaSalida: new Date() } : {}),
      }, include: { unidad: true } })
      const config = await tx.configuracionAutomatizacion.findUnique({ where: { id: "global" } }) ?? DEFAULT_AUTOMATION
      if (config.activa && config.avisosVisitas) await notifyUsers(tx, current.usuarioId ? [current.usuarioId] : await ownerIds(tx,current.unidadId), "visita:"+id+":"+estado, estado === "EN_CURSO" ? "Tu visita ingresó" : estado === "FINALIZADA" ? "Tu visita salió" : "Visita cancelada", current.nombres+" "+current.apellidos, "/dashboard/propietario/visitantes", "VISITA")
      return updated
    })
    return NextResponse.json(visit)
  } catch (error) { return apiError(error) }
}

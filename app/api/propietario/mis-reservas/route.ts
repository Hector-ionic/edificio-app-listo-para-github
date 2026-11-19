import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireRoles, apiError } from "@/lib/api"
import { serializable } from "@/lib/transaction"
import { validateReservation } from "@/lib/reservas"
import { storedDate } from "@/lib/dates"
import { ReservaSchema } from "@/types/reserva"
import { DEFAULT_AUTOMATION } from "@/types/automatizacion"
import { notifyUsers } from "@/lib/notifications"
import { getResidentContext, assertResidentUnit, residentRecordWhere, residentPortal } from "@/lib/resident-access"

export async function GET() {
  try {
    const access = await requireRoles("Propietario", "Inquilino")
    if (access.response) return access.response
    const context = await getResidentContext(prisma, access.user.id)
    const reservas = await prisma.reserva.findMany({
      where: residentRecordWhere(context),
      include: { areaComun: true, unidad: true }, orderBy: { fecha: "desc" },
    })
    return NextResponse.json(reservas)
  } catch (error) { return apiError(error) }
}
export async function POST(request: Request) {
  try {
    const access = await requireRoles("Propietario", "Inquilino")
    if (access.response) return access.response
    const body = await request.json()
    const data = ReservaSchema.parse({ ...body, estado: "PENDIENTE" })
    const reserva = await serializable(async tx => {
      const context = await getResidentContext(tx, access.user.id)
      const residentUnit = assertResidentUnit(context, data.unidadId, data.fecha)
      await validateReservation(tx, data)
      const config = await tx.configuracionAutomatizacion.findUnique({ where: { id: "global" } }) ?? DEFAULT_AUTOMATION
      const minutes = (t: string) => Number(t.slice(0,2))*60 + Number(t.slice(3))
      const automatic = config.activa && config.reservasAutomaticas && minutes(data.horaFin)-minutes(data.horaInicio) <= config.duracionReservaMaxHoras*60
      const created = await tx.reserva.create({ data: { ...data, usuarioId: access.user.id, alquilerId: residentUnit.alquilerId ?? null, estado: automatic ? "APROBADA" : "PENDIENTE", fecha: storedDate(data.fecha) }, include: { areaComun: true, unidad: true } })
      await notifyUsers(tx, [access.user.id], "reserva:"+created.id, automatic ? "Reserva aprobada" : "Reserva recibida", created.areaComun.nombre+" para "+data.fecha+" de "+data.horaInicio+" a "+data.horaFin, residentPortal(context.role)+"/reservas", "RESERVA")
      return created
    })
    return NextResponse.json(reserva, { status: 201 })
  } catch (error) { return apiError(error) }
}

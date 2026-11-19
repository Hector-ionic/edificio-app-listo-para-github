import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireRoles, apiError } from "@/lib/api"
import { serializable } from "@/lib/transaction"
import { validateReservation } from "@/lib/reservas"
import { storedDate } from "@/lib/dates"
import { ReservaSchema } from "@/types/reserva"

export async function GET() {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response
    return NextResponse.json(await prisma.reserva.findMany({ include: { areaComun: true, unidad: true }, orderBy: { fecha: "desc" } }))
  } catch (error) { return apiError(error) }
}
export async function POST(request: Request) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response
    const data = ReservaSchema.parse(await request.json())
    const reserva = await serializable(async tx => {
      await validateReservation(tx, data)
      return tx.reserva.create({ data: { ...data, fecha: storedDate(data.fecha) }, include: { areaComun: true, unidad: true } })
    })
    return NextResponse.json(reserva, { status: 201 })
  } catch (error) { return apiError(error) }
}

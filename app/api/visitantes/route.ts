import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireRoles, apiError, ApiError } from "@/lib/api"
import { storedDate, todayInBolivia } from "@/lib/dates"
import { visitToken } from "@/lib/qr"
import { VisitanteSchema } from "@/types/visitante"

export async function GET() {
  try {
    const access = await requireRoles("Admin", "Guardia")
    if (access.response) return access.response
    const visitas = await prisma.visitante.findMany({ include: { unidad: true }, orderBy: [{ estado: "asc" }, { fechaVisita: "desc" }] })
    return NextResponse.json(visitas.map(v => ({ ...v, qrToken: visitToken(v) })))
  } catch (error) { return apiError(error) }
}
export async function POST(request: Request) {
  try {
    const access = await requireRoles("Admin", "Guardia")
    if (access.response) return access.response
    const data = VisitanteSchema.parse(await request.json())
    if (data.fechaVisita < todayInBolivia()) throw new ApiError(400, "La fecha de visita no puede estar en el pasado")
    const visit = await prisma.visitante.create({ data: { ...data, fechaVisita: storedDate(data.fechaVisita) }, include: { unidad: true } })
    return NextResponse.json({ ...visit, qrToken: visitToken(visit) }, { status: 201 })
  } catch (error) { return apiError(error) }
}

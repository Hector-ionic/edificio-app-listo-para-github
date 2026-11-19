import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireRoles, apiError, ApiError } from "@/lib/api"
import { serializable } from "@/lib/transaction"
import { storedDate, todayInBolivia } from "@/lib/dates"
import { visitToken } from "@/lib/qr"
import { VisitanteSchema } from "@/types/visitante"
import { getResidentContext, assertResidentUnit, residentRecordWhere } from "@/lib/resident-access"

export async function GET() {
  try {
    const access = await requireRoles("Propietario", "Inquilino")
    if (access.response) return access.response
    const context = await getResidentContext(prisma, access.user.id)
    const visitas = await prisma.visitante.findMany({
      where: residentRecordWhere(context),
      include: { unidad: true }, orderBy: { fechaVisita: "desc" },
    })
    return NextResponse.json(visitas.map(v => ({ ...v, qrToken: visitToken(v) })))
  } catch (error) { return apiError(error) }
}
export async function POST(request: Request) {
  try {
    const access = await requireRoles("Propietario", "Inquilino")
    if (access.response) return access.response
    const data = VisitanteSchema.parse(await request.json())
    if (data.fechaVisita < todayInBolivia()) throw new ApiError(400, "La fecha de visita no puede estar en el pasado")
    const visit = await serializable(async tx => {
      const context = await getResidentContext(tx, access.user.id)
      const residentUnit = assertResidentUnit(context, data.unidadId, data.fechaVisita)
      return tx.visitante.create({ data: { ...data, usuarioId: access.user.id, alquilerId: residentUnit.alquilerId ?? null, fechaVisita: storedDate(data.fechaVisita) }, include: { unidad: true } })
    })
    return NextResponse.json({ ...visit, qrToken: visitToken(visit) }, { status: 201 })
  } catch (error) { return apiError(error) }
}

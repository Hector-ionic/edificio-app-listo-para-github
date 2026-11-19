import { NextResponse } from "next/server"
import { requireRoles, apiError, ApiError } from "@/lib/api"
import { prisma } from "@/lib/prisma"
import { serializable } from "@/lib/transaction"
import { storedDate } from "@/lib/dates"
import { audit } from "@/lib/notifications"
import { AlquilerSchema } from "@/types/inquilino"
import { validateRentalPeriod, syncRentalUnit, lockRentalUnit } from "@/lib/alquileres"
import { requireRentalReader, rentalScope } from "@/lib/rental-access"

export async function GET() {
  try {
    const user = await requireRentalReader()
    return NextResponse.json(await prisma.alquiler.findMany({ where: rentalScope(user), orderBy: [{ fechaInicio: "desc" }], include: {
      inquilino: { select: { id: true, nombres: true, apellidos: true, documentoIdentidad: true } },
      unidad: { select: { id: true, numeroNombre: true } },
    } }), { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) { return apiError(error) }
}

export async function POST(request: Request) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response
    const input = AlquilerSchema.parse(await request.json())
    const data = { ...input, fechaInicio: storedDate(input.fechaInicio), fechaFin: input.fechaFin ? storedDate(input.fechaFin) : null }
    const rental = await serializable(async tx => {
      await lockRentalUnit(tx, data.unidadId)
      const unit = await tx.unidad.findUnique({ where: { id: data.unidadId }, select: { tipoUnidad: true } })
      const tenant = await tx.inquilino.findUnique({ where: { id: data.inquilinoId }, select: { activo: true } })
      if (!unit || unit.tipoUnidad === "AREA_COMUN") throw new ApiError(400, "Selecciona un departamento residencial")
      if (!tenant?.activo) throw new ApiError(400, "Selecciona un inquilino activo")
      await validateRentalPeriod(tx, data.unidadId, data)
      const created = await tx.alquiler.create({ data })
      await syncRentalUnit(tx, data.unidadId)
      await audit(tx, access.user.id, "ALQUILER_REGISTRADO", created.id, { unidadId: data.unidadId, inquilinoId: data.inquilinoId, responsableExpensas: data.responsableExpensas })
      return created
    })
    return NextResponse.json(rental, { status: 201 })
  } catch (error) { return apiError(error) }
}

import { NextResponse } from "next/server"
import { requireRoles, apiError, ApiError } from "@/lib/api"
import { serializable } from "@/lib/transaction"
import { storedDate } from "@/lib/dates"
import { audit } from "@/lib/notifications"
import { AlquilerUpdateSchema } from "@/types/inquilino"
import { validateRentalPeriod, syncRentalUnit, cancelDepartingAuthorizations, lockRentalUnit } from "@/lib/alquileres"
import { assertRentalOwnership, assertRentalWriteOrigin } from "@/lib/rental-access"

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireRoles("Admin", "Propietario")
    if (access.response) return access.response
    if (access.user.role === "Propietario") assertRentalWriteOrigin(request)
    const { id } = await params
    const input = AlquilerUpdateSchema.parse(await request.json())
    const updated = await serializable(async tx => {
      const current = await tx.alquiler.findUnique({ where: { id } })
      if (!current) throw new ApiError(404, "Alquiler no encontrado")
      await lockRentalUnit(tx, current.unidadId)
      if (access.user.role === "Propietario") await assertRentalOwnership(tx, access.user.propietarioId, current.unidadId)
      const fechaFin = input.fechaFin === undefined ? current.fechaFin : input.fechaFin ? storedDate(input.fechaFin) : null
      await validateRentalPeriod(tx, current.unidadId, { fechaInicio: current.fechaInicio, fechaFin }, id)
      const result = await tx.alquiler.update({ where: { id }, data: { ...input, fechaFin } })
      await cancelDepartingAuthorizations(tx, id, fechaFin)
      await syncRentalUnit(tx, current.unidadId)
      await audit(tx, access.user.id, "ALQUILER_ACTUALIZADO", id, { fechaFin: fechaFin?.toISOString() ?? null, responsableExpensas: result.responsableExpensas })
      return result
    })
    return NextResponse.json(updated, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) { return apiError(error) }
}

import { NextResponse } from "next/server"
import { requireRoles, apiError, ApiError } from "@/lib/api"
import { BajaSchema } from "@/lib/ownership"
import { serializable } from "@/lib/transaction"
import { assertRentalOwnership, assertRentalWriteOrigin } from "@/lib/rental-access"
import { storedDate, dateKey } from "@/lib/dates"
import { lockRentalUnit, syncRentalUnit, cancelDepartingAuthorizations } from "@/lib/alquileres"
import { audit } from "@/lib/notifications"
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireRoles("Admin", "Propietario"); if (access.response) return access.response
    assertRentalWriteOrigin(request)
    const { id } = await params, input = BajaSchema.parse(await request.json()), end = storedDate(input.fecha)
    const result = await serializable(async tx => {
      const tenant = await tx.inquilino.findUnique({ where: { id }, select: { activo: true } })
      if (!tenant) throw new ApiError(404, "Inquilino no encontrado")
      if (!tenant.activo) throw new ApiError(409, "Este inquilino ya está dado de baja")
      const rentals = await tx.alquiler.findMany({ where: { inquilinoId: id, OR: [{ fechaFin: null }, { fechaFin: { gt: end } }] }, orderBy: { unidadId: "asc" } })
      if (access.user.role === "Propietario") {
        const history = await tx.alquiler.findMany({ where: { inquilinoId: id }, select: { unidadId: true } })
        if (!history.length) throw new ApiError(403, "No puedes dar de baja a un inquilino ajeno")
        for (const rental of history) await assertRentalOwnership(tx, access.user.propietarioId, rental.unidadId)
      }
      for (const rental of rentals) {
        await lockRentalUnit(tx, rental.unidadId)
        if (dateKey(rental.fechaInicio) >= input.fecha) throw new ApiError(409, "Hay un alquiler que empieza en la fecha de baja o después. Administración debe revisar ese período")
        await tx.alquiler.update({ where: { id: rental.id }, data: { fechaFin: end } })
        await cancelDepartingAuthorizations(tx, rental.id, end)
        await syncRentalUnit(tx, rental.unidadId)
      }
      await tx.inquilino.update({ where: { id }, data: { activo: false } })
      await tx.usuario.updateMany({ where: { inquilinoId: id }, data: { activo: false } })
      await audit(tx, access.user.id, "INQUILINO_DADO_DE_BAJA", id, { ...input, alquileresCerrados: rentals.length })
      return { id, activo: false, alquileresCerrados: rentals.length, historialConservado: true }
    })
    return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) { return apiError(error) }
}

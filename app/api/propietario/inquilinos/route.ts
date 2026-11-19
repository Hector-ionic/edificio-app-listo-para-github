import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { randomBytes } from "node:crypto"
import { requireRoles, apiError, ApiError } from "@/lib/api"
import { prisma } from "@/lib/prisma"
import { serializable } from "@/lib/transaction"
import { audit } from "@/lib/notifications"
import { storedDate } from "@/lib/dates"
import { OwnerTenantSchema } from "@/lib/owner-tenant"
import { assertRentalOwnership, assertRentalWriteOrigin } from "@/lib/rental-access"
import { lockRentalUnit, validateRentalPeriod, syncRentalUnit } from "@/lib/alquileres"

const headers = { "Cache-Control": "private, no-store" }

export async function GET() {
  try {
    const access = await requireRoles("Propietario")
    if (access.response) return access.response
    if (!access.user.propietarioId) throw new ApiError(403, "Esta cuenta no tiene un propietario vinculado")
    const scope = { unidad: { propietarios: { some: { propietarioId: access.user.propietarioId, vigente: true } } } }
    return NextResponse.json(await prisma.inquilino.findMany({
      where: { alquileres: { some: scope } }, orderBy: [{ apellidos: "asc" }, { nombres: "asc" }],
      select: { id: true, nombres: true, apellidos: true, documentoIdentidad: true, telefono: true, email: true, activo: true,
        alquileres: { where: scope, orderBy: { fechaInicio: "desc" }, include: { unidad: { select: { id: true, numeroNombre: true } } } } },
    }), { headers })
  } catch (error) { return apiError(error) }
}

export async function POST(request: Request) {
  try {
    const access = await requireRoles("Propietario")
    if (access.response) return access.response
    assertRentalWriteOrigin(request)
    const { password, email, unidadId, fechaInicio, fechaFin, cantidadHabitantes, responsableExpensas, acuerdoExpensas, ...person } = OwnerTenantSchema.parse(await request.json())
    const initialPassword = password || randomBytes(18).toString("base64url")
    const hashed = await bcrypt.hash(initialPassword, 12)
    const result = await serializable(async tx => {
      await lockRentalUnit(tx, unidadId)
      await assertRentalOwnership(tx, access.user.propietarioId, unidadId)
      const unit = await tx.unidad.findUnique({ where: { id: unidadId }, select: { tipoUnidad: true } })
      if (!unit || unit.tipoUnidad === "AREA_COMUN") throw new ApiError(400, "Selecciona un departamento residencial")
      const period = { fechaInicio: storedDate(fechaInicio), fechaFin: fechaFin ? storedDate(fechaFin) : null }
      await validateRentalPeriod(tx, unidadId, period)
      const role = await tx.rol.upsert({ where: { nombre: "INQUILINO" }, update: {}, create: { nombre: "INQUILINO", descripcion: "Residente con alquiler vigente" } })
      const inquilino = await tx.inquilino.create({ data: { ...person, activo: true, email: email || null,
        usuario: { create: { nombres: person.nombres, apellidos: person.apellidos, activo: true,
          email: email || `inquilino.${randomBytes(12).toString("hex")}@habinexo.local`, password: hashed, rolId: role.id } },
      }, select: { id: true, nombres: true, apellidos: true, documentoIdentidad: true, telefono: true, email: true, activo: true,
        usuario: { select: { id: true, email: true, activo: true } } } })
      const alquiler = await tx.alquiler.create({ data: { unidadId, inquilinoId: inquilino.id, ...period, cantidadHabitantes, responsableExpensas, acuerdoExpensas } })
      await syncRentalUnit(tx, unidadId)
      await audit(tx, access.user.id, "INQUILINO_REGISTRADO_POR_PROPIETARIO", inquilino.id, { unidadId, alquilerId: alquiler.id })
      await audit(tx, access.user.id, "ALQUILER_REGISTRADO", alquiler.id, { unidadId, inquilinoId: inquilino.id, responsableExpensas })
      return { inquilino, alquiler }
    })
    return NextResponse.json({ ...result, ...(password ? {} : { passwordInicial: initialPassword }) }, { status: 201, headers })
  } catch (error) { return apiError(error) }
}

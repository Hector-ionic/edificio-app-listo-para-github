import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { randomBytes } from "node:crypto"
import { prisma } from "@/lib/prisma"
import { requireRoles, apiError } from "@/lib/api"
import { PropietarioSchema } from "@/types/propietario"
import { serializable } from "@/lib/transaction"
import { assignOwnership } from "@/lib/ownership"
import { audit } from "@/lib/notifications"
import { assertRentalWriteOrigin } from "@/lib/rental-access"
const includeUnits = { unidades: { where: { vigente: true }, include: { unidad: { select: { id: true, numeroNombre: true, bloque: true, piso: true, tipoUnidad: true } } } } }
export async function GET() {
  try {
    const access = await requireRoles("Admin"); if (access.response) return access.response
    return NextResponse.json(await prisma.propietario.findMany({ orderBy: [{ apellidos: "asc" }, { nombres: "asc" }], include: includeUnits }), { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) { return apiError(error) }
}
export async function POST(request: Request) {
  try {
    const access = await requireRoles("Admin"); if (access.response) return access.response
    assertRentalWriteOrigin(request)
    const { unidades, email, ...data } = PropietarioSchema.parse(await request.json())
    const passwordInicial = randomBytes(18).toString("base64url"), password = await bcrypt.hash(passwordInicial, 12)
    const owner = await serializable(async tx => {
      const role = await tx.rol.upsert({ where: { nombre: "PROPIETARIO" }, update: {}, create: { nombre: "PROPIETARIO" } })
      const created = await tx.propietario.create({ data: { ...data, email: email || null, usuario: { create: { nombres: data.nombres, apellidos: data.apellidos,
        email: email || `propietario.${randomBytes(12).toString("hex")}@habinexo.local`, password, rolId: role.id } } } })
      for (const unit of [...unidades].sort((a,b) => a.unidadId.localeCompare(b.unidadId))) await assignOwnership(tx, created.id, unit)
      await audit(tx, access.user.id, "PROPIETARIO_REGISTRADO", created.id, { unidades: unidades.map(u => u.unidadId) })
      return tx.propietario.findUniqueOrThrow({ where: { id: created.id }, include: includeUnits })
    })
    return NextResponse.json({ ...owner, passwordInicial }, { status: 201, headers: { "Cache-Control": "private, no-store" } })
  } catch (error) { return apiError(error) }
}

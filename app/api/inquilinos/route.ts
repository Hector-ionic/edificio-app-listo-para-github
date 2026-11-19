import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { randomBytes } from "node:crypto"
import { requireRoles, apiError } from "@/lib/api"
import { prisma } from "@/lib/prisma"
import { serializable } from "@/lib/transaction"
import { audit } from "@/lib/notifications"
import { InquilinoSchema } from "@/types/inquilino"
import { currentRentalWhere } from "@/lib/rental-period"

export async function GET() {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response
    return NextResponse.json(await prisma.inquilino.findMany({
      orderBy: [{ apellidos: "asc" }, { nombres: "asc" }],
      include: { usuario: { select: { id: true, activo: true, email: true } },
        alquileres: { where: currentRentalWhere(), include: { unidad: { select: { id: true, numeroNombre: true } } } } },
    }))
  } catch (error) { return apiError(error) }
}

export async function POST(request: Request) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response
    const { password, email, ...data } = InquilinoSchema.parse(await request.json())
    const initialPassword = password || randomBytes(18).toString("base64url")
    const hashed = await bcrypt.hash(initialPassword, 12)
    const tenant = await serializable(async tx => {
      const role = await tx.rol.upsert({ where: { nombre: "INQUILINO" }, update: {}, create: { nombre: "INQUILINO", descripcion: "Residente con alquiler vigente" } })
      const created = await tx.inquilino.create({ data: { ...data, email: email || null,
        usuario: { create: { nombres: data.nombres, apellidos: data.apellidos,
          email: email || `inquilino.${randomBytes(12).toString("hex")}@habinexo.local`,
          password: hashed, rolId: role.id, activo: data.activo } },
      }, include: { usuario: { select: { id: true, activo: true, email: true } } } })
      await audit(tx, access.user.id, "INQUILINO_REGISTRADO", created.id, { documentoIdentidad: data.documentoIdentidad })
      return created
    })
    return NextResponse.json({ ...tenant, ...(password ? {} : { passwordInicial: initialPassword }) }, { status: 201, headers: { "Cache-Control": "no-store" } })
  } catch (error) { return apiError(error) }
}

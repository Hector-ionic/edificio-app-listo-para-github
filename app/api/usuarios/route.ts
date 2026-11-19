import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { requireRoles, apiError, ApiError } from "@/lib/api"
import { normalizeRole } from "@/lib/roles"
import { publicUserSelect, validateResidentUser } from "@/lib/usuarios"
import { UsuarioSchema } from "@/types/usuario"
import { serializable } from "@/lib/transaction"

export async function GET() {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response
    return NextResponse.json(await prisma.usuario.findMany({ select: publicUserSelect, orderBy: { apellidos: "asc" } }))
  } catch (error) { return apiError(error) }
}
export async function POST(request: Request) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response
    const data = UsuarioSchema.parse(await request.json())
    const password = await bcrypt.hash(data.password, 10)
    const user = await serializable(async tx => {
      const role = await tx.rol.findUnique({ where: { id: data.rolId } })
      const normalized = role && normalizeRole(role.nombre)
      if (!normalized) throw new ApiError(400, "El rol seleccionado no tiene permisos definidos")
      await validateResidentUser(tx, normalized, data)
      return tx.usuario.create({ data: { ...data, password }, select: publicUserSelect })
    })
    return NextResponse.json(user, { status: 201 })
  } catch (error) { return apiError(error) }
}

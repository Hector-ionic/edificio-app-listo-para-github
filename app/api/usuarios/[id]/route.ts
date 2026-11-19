import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { requireRoles, apiError, ApiError } from "@/lib/api"
import { normalizeRole } from "@/lib/roles"
import { publicUserSelect, validateResidentUser } from "@/lib/usuarios"
import { UsuarioUpdateSchema } from "@/types/usuario"
import { serializable } from "@/lib/transaction"

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response
    const { id } = await params
    const data = UsuarioUpdateSchema.parse(await request.json())
    if (data.password) data.password = await bcrypt.hash(data.password, 10)
    const result = await serializable(async tx => {
      const current = await tx.usuario.findUnique({ where: { id }, include: { rol: true } })
      if (!current) throw new ApiError(404, "Usuario no encontrado")
      let normalized = normalizeRole(current.rol.nombre)
      if (data.rolId) {
        const role = await tx.rol.findUnique({ where: { id: data.rolId } })
        if (!role || !normalizeRole(role.nombre)) throw new ApiError(400, "El rol seleccionado no tiene permisos definidos")
        normalized = normalizeRole(role.nombre)
        if (id === access.user.id && normalizeRole(role.nombre) !== "Admin") throw new ApiError(400, "No puedes quitarte el rol de administrador")
      }
      if (id === access.user.id && data.activo === false) throw new ApiError(400, "No puedes desactivar tu propia cuenta")
      if (!normalized) throw new ApiError(400, "El rol de la cuenta no tiene permisos definidos")
      await validateResidentUser(tx, normalized, {
        propietarioId: data.propietarioId === undefined ? current.propietarioId : data.propietarioId,
        inquilinoId: data.inquilinoId === undefined ? current.inquilinoId : data.inquilinoId,
      }, id)
      return tx.usuario.update({ where: { id }, data, select: publicUserSelect })
    })
    return NextResponse.json(result)
  } catch (error) { return apiError(error) }
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response
    const { id } = await params
    if (id === access.user.id) throw new ApiError(400, "No puedes eliminar tu propia cuenta")
    await prisma.usuario.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) { return apiError(error) }
}

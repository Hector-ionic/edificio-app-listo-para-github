import type { Prisma } from "@prisma/client"
import { ApiError } from "@/lib/api"
import type { AppRole } from "@/lib/roles"

export const publicUserSelect = {
  id: true, nombres: true, apellidos: true, email: true, rolId: true,
  propietarioId: true, inquilinoId: true, activo: true, createdAt: true, updatedAt: true,
  rol: true, propietario: true, inquilino: true,
} satisfies Prisma.UsuarioSelect

export async function validateResidentUser(db: Prisma.TransactionClient, role: AppRole, links: { propietarioId?: string | null; inquilinoId?: string | null }, userId?: string) {
  if (role === "Inquilino") {
    if (!links.inquilinoId || links.propietarioId) throw new ApiError(400, "Vincula un inquilino registrado y elimina el vínculo de propietario. También puedes crear su cuenta desde Inquilinos.")
    const tenant = await db.inquilino.findUnique({ where: { id: links.inquilinoId }, select: { id: true, activo: true, usuario: { select: { id: true } } } })
    if (!tenant?.activo) throw new ApiError(400, "Selecciona un inquilino activo")
    if (tenant.usuario && tenant.usuario.id !== userId) throw new ApiError(409, "El inquilino ya tiene una cuenta. Edita esa cuenta en lugar de crear otra.")
  } else if (role === "Propietario") {
    if (!links.propietarioId || links.inquilinoId) throw new ApiError(400, "Vincula un propietario registrado y elimina el vínculo de inquilino")
    const owner = await db.propietario.findUnique({ where: { id: links.propietarioId }, select: { id: true, usuario: { select: { id: true } } } })
    if (!owner) throw new ApiError(400, "Propietario no encontrado")
    if (owner.usuario && owner.usuario.id !== userId) throw new ApiError(409, "El propietario ya tiene una cuenta. Edita esa cuenta en lugar de crear otra.")
  } else if (links.propietarioId || links.inquilinoId) throw new ApiError(400, "Solo los roles de residente pueden tener un perfil de propietario o inquilino")
}

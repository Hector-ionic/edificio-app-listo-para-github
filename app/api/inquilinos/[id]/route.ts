import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { randomBytes } from "node:crypto"
import { requireRoles, apiError, ApiError } from "@/lib/api"
import { serializable } from "@/lib/transaction"
import { audit } from "@/lib/notifications"
import { InquilinoSchema } from "@/types/inquilino"
import { currentRentalWhere } from "@/lib/rental-period"

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response
    const { id } = await params
    const { password, email, ...data } = InquilinoSchema.parse(await request.json())
    const result = await serializable(async tx => {
      const current = await tx.inquilino.findUnique({ where: { id }, include: { usuario: { select: { id: true } } } })
      if (!current) throw new ApiError(404, "Inquilino no encontrado")
      if (!data.activo && await tx.alquiler.findFirst({ where: { inquilinoId: id, ...currentRentalWhere() } })) {
        throw new ApiError(409, "Registra primero la fecha de salida de sus alquileres vigentes")
      }
      const updated = await tx.inquilino.update({ where: { id }, data: { ...data, email: email || null } })
      if (current.usuario) await tx.usuario.update({ where: { id: current.usuario.id }, data: {
        nombres: data.nombres, apellidos: data.apellidos, activo: data.activo,
        email: email || `inquilino.${randomBytes(12).toString("hex")}@habinexo.local`, ...(password ? { password: await bcrypt.hash(password, 12) } : {}),
      } })
      await audit(tx, access.user.id, "INQUILINO_ACTUALIZADO", id, { activo: data.activo })
      return updated
    })
    return NextResponse.json(result)
  } catch (error) { return apiError(error) }
}

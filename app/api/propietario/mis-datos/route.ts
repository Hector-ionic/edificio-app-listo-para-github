import { requireRoles, apiError } from "@/lib/api"
// API: /api/propietario/mis-datos
// Obtiene datos del propietario vinculado al usuario autenticado
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getResidentContext } from "@/lib/resident-access"

export async function GET() {
  try {
    const access = await requireRoles("Propietario", "Inquilino")
    if (access.response) return access.response



    const context = await getResidentContext(prisma, access.user.id)
    const units = await prisma.unidad.findMany({ where: { id: { in: context.units.map(u => u.unidadId) } } })
    if (context.role === "Inquilino") {
      const tenant = await prisma.inquilino.findUnique({ where: { id: context.inquilinoId! }, select: { id: true, nombres: true, apellidos: true } })
      return NextResponse.json({ ...tenant, tipoResidente: "INQUILINO", unidades: context.units.map(r => ({ ...r, unidad: units.find(u => u.id === r.unidadId) })) })
    }
    if (!context.propietarioId) return NextResponse.json({ error: "No se encontró propietario vinculado" }, { status: 404 })
    const owner = await prisma.propietario.findUnique({ where: { id: context.propietarioId }, select: { id: true, nombres: true, apellidos: true } })
    return NextResponse.json({ ...owner, tipoResidente: "PROPIETARIO", unidades: context.units.map(r => ({ ...r, unidad: units.find(u => u.id === r.unidadId) })) })
  } catch (error) {
    return apiError(error)
  }
}

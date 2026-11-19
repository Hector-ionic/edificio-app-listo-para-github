import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { requireRoles, apiError, ApiError } from "@/lib/api"
import { normalizeRole } from "@/lib/roles"

export async function GET() {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response
    return NextResponse.json(await prisma.rol.findMany({ orderBy: { nombre: "asc" } }))
  } catch (error) { return apiError(error) }
}
export async function POST(request: Request) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response
    const data = z.object({ nombre: z.string().min(1), descripcion: z.string().max(500).optional().nullable() }).parse(await request.json())
    const role = normalizeRole(data.nombre)
    if (!role) throw new ApiError(400, "Selecciona Admin, Propietario, Inquilino o Guardia")
    return NextResponse.json(await prisma.rol.create({ data: { ...data, nombre: role.toUpperCase() } }), { status: 201 })
  } catch (error) { return apiError(error) }
}

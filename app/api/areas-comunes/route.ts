import { AreaComunSchema } from "@/types/area-comun"
import { requireRoles, apiError } from "@/lib/api"
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET() {
  try {
    const access = await requireRoles("Admin", "Propietario", "Inquilino", "Guardia")
    if (access.response) return access.response

    const areasComunes = await prisma.areaComun.findMany({
      where: access.user.role === "Admin" ? {} : { activa: true },
      orderBy: { nombre: "asc" },
    })
    return NextResponse.json(areasComunes)
  } catch (error) { return apiError(error) }
}

export async function POST(request: Request) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response

    const data = AreaComunSchema.parse(await request.json())
    
    // Validar datos básicos
    if (!data.nombre || !data.capacidadMax || !data.horaInicio || !data.horaFin) {
      return NextResponse.json(
        { error: "Faltan datos requeridos" },
        { status: 400 }
      )
    }

    const areaComun = await prisma.areaComun.create({
      data: {
        nombre: data.nombre,
        descripcion: data.descripcion || "",
        capacidadMax: data.capacidadMax,
        horaInicio: data.horaInicio,
        horaFin: data.horaFin,
        activa: data.activa !== undefined ? data.activa : true,
      },
    })

    return NextResponse.json(areaComun)
  } catch (error) { return apiError(error) }
}

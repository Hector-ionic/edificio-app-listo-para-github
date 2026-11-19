import { AreaComunSchema } from "@/types/area-comun"
import { requireRoles, apiError } from "@/lib/api"
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response

    const { id } = await params
    const data = AreaComunSchema.parse(await request.json())

    // Validar datos básicos
    if (!data.nombre || !data.capacidadMax || !data.horaInicio || !data.horaFin) {
      return NextResponse.json(
        { error: "Faltan datos requeridos" },
        { status: 400 }
      )
    }

    const areaComun = await prisma.areaComun.update({
      where: { id },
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

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response

    const { id } = await params
    await prisma.areaComun.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) { return apiError(error) }
}

import { requireRoles } from "@/lib/api"
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response

    const { id } = await params
    const body = await request.json()
    
    // Si hay fecha de expiración, convertirla
    if (body.fechaExpiracion) {
      body.fechaExpiracion = new Date(body.fechaExpiracion)
    }

    const comunicadoActualizado = await prisma.comunicado.update({
      where: { id },
      data: body,
    })

    return NextResponse.json(comunicadoActualizado)
  } catch (error) {
    console.error("Error al actualizar comunicado:", error)
    return NextResponse.json(
      { error: "Error al actualizar el comunicado" },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response

    const { id } = await params
    
    await prisma.comunicado.delete({
      where: { id },
    })

    return new NextResponse(null, { status: 204 })
  } catch (error) {
    console.error("Error al eliminar comunicado:", error)
    return NextResponse.json(
      { error: "Error al eliminar el comunicado" },
      { status: 500 }
    )
  }
}

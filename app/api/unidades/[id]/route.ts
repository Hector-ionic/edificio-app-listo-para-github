import { requireRoles } from "@/lib/api"
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { UnidadUpdateSchema } from "@/types/unidad"
import { ZodError } from "zod"

// GET /api/unidades/[id] - Obtener una unidad específica
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const access = await requireRoles("Admin", "Guardia")
    if (access.response) return access.response

    const { id } = await params
    const unidad = await prisma.unidad.findUnique({
      where: { id },
    })

    if (!unidad) {
      return NextResponse.json(
        { error: "Unidad no encontrada" },
        { status: 404 }
      )
    }

    return NextResponse.json(unidad)
  } catch (error) {
    console.error("Error al obtener unidad:", error)
    return NextResponse.json(
      { error: "Error al obtener la unidad" },
      { status: 500 }
    )
  }
}

// PATCH /api/unidades/[id] - Actualizar una unidad
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response

    const { id } = await params
    const body = await request.json()

    // Validar datos con Zod
    const validatedData = UnidadUpdateSchema.parse(body)

    // Verificar si la unidad existe
    const existente = await prisma.unidad.findUnique({
      where: { id },
    })

    if (!existente) {
      return NextResponse.json(
        { error: "Unidad no encontrada" },
        { status: 404 }
      )
    }

    // Si se está actualizando el numeroNombre, verificar que no exista otro con ese nombre
    if (validatedData.numeroNombre && validatedData.numeroNombre !== existente.numeroNombre) {
      const duplicado = await prisma.unidad.findUnique({
        where: { numeroNombre: validatedData.numeroNombre },
      })

      if (duplicado) {
        return NextResponse.json(
          { error: "Ya existe una unidad con ese número o nombre" },
          { status: 400 }
        )
      }
    }

    // Actualizar la unidad
    const unidad = await prisma.unidad.update({
      where: { id },
      data: validatedData,
    })

    return NextResponse.json(unidad)
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Datos inválidos", details: error.issues },
        { status: 400 }
      )
    }

    console.error("Error al actualizar unidad:", error)
    return NextResponse.json(
      { error: "Error al actualizar la unidad" },
      { status: 500 }
    )
  }
}

// DELETE /api/unidades/[id] - Eliminar una unidad
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response

    const { id } = await params

    // Verificar si la unidad existe
    const existente = await prisma.unidad.findUnique({
      where: { id },
    })

    if (!existente) {
      return NextResponse.json(
        { error: "Unidad no encontrada" },
        { status: 404 }
      )
    }

    // Eliminar la unidad
    await prisma.unidad.delete({
      where: { id },
    })

    return NextResponse.json(
      { message: "Unidad eliminada correctamente" },
      { status: 200 }
    )
  } catch (error) {
    console.error("Error al eliminar unidad:", error)
    return NextResponse.json(
      { error: "Error al eliminar la unidad" },
      { status: 500 }
    )
  }
}

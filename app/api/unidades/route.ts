import { requireRoles } from "@/lib/api"
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { UnidadSchema } from "@/types/unidad"
import { ZodError } from "zod"
import { currentRentalWhere, rentalContains, currentOccupancy } from "@/lib/rental-period"
import { storedDate, todayInBolivia } from "@/lib/dates"

// GET /api/unidades - Listar todas las unidades
export async function GET() {
  try {
    const access = await requireRoles("Admin", "Guardia")
    if (access.response) return access.response



    const unidades = await prisma.unidad.findMany({
      include: {
        _count: { select: { alquileres: true } },
        alquileres: { where: { OR: [currentRentalWhere(), { fechaInicio: { gt: storedDate(todayInBolivia()) } }] }, orderBy: { fechaInicio: "asc" },
          select: { id: true, fechaInicio: true, fechaFin: true, inquilino: { select: { nombres: true, apellidos: true } } } },
      },
      orderBy: [
        { bloque: "asc" },
        { piso: "asc" },
        { numeroNombre: "asc" },
      ],
    })

    return NextResponse.json(unidades.map(({ alquileres, _count, ...unidad }) => {
      const current = alquileres.find(a => rentalContains(a, todayInBolivia())) ?? null
      const upcoming = alquileres.find(a => a.fechaInicio > storedDate(todayInBolivia())) ?? null
      return { ...unidad,
        estadoOcupacion: currentOccupancy(unidad.estado, !!current, _count.alquileres),
        alquilerVigente: access.user.role === "Admin" ? current : current ? { id: current.id, fechaInicio: current.fechaInicio, fechaFin: current.fechaFin } : null,
        alquilerProgramado: access.user.role === "Admin" ? upcoming : null,
        faltaRegistrarInquilino: unidad.estado === "ALQUILADO" && _count.alquileres === 0,
      }
    }))
  } catch (error) {
    console.error("Error al obtener unidades:", error)
    return NextResponse.json(
      { error: "Error al obtener las unidades" },
      { status: 500 }
    )
  }
}

// POST /api/unidades - Crear nueva unidad
export async function POST(request: NextRequest) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response



    const body = await request.json()
    
    // Validar datos con Zod
    const validatedData = UnidadSchema.parse(body)

    // Verificar si ya existe una unidad con ese número/nombre
    const existente = await prisma.unidad.findUnique({
      where: { numeroNombre: validatedData.numeroNombre },
    })

    if (existente) {
      return NextResponse.json(
        { error: "Ya existe una unidad con ese número o nombre" },
        { status: 400 }
      )
    }

    // Crear la unidad
    const unidad = await prisma.unidad.create({
      data: validatedData,
    })

    return NextResponse.json(unidad, { status: 201 })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Datos inválidos", details: error.issues },
        { status: 400 }
      )
    }

    console.error("Error al crear unidad:", error)
    return NextResponse.json(
      { error: "Error al crear la unidad" },
      { status: 500 }
    )
  }
}

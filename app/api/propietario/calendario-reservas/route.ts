import { requireRoles } from "@/lib/api"
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET() {
  try {
    const access = await requireRoles("Propietario", "Inquilino")
    if (access.response) return access.response



    // Propietarios pueden ver todas las reservas aprobadas o pendientes para no encimarse
    const reservas = await prisma.reserva.findMany({
      where: {
        estado: {
          in: ["APROBADA", "PENDIENTE"]
        }
      },
      select: {
        id: true,
        fecha: true,
        horaInicio: true,
        horaFin: true,
        estado: true,
        areaComun: {
          select: { id: true, nombre: true }
        },
      },
      orderBy: { fecha: "asc" },
    })

    // La disponibilidad común no divulga motivos, autores ni departamentos ajenos.
    return NextResponse.json(reservas.map(r => ({ ...r, unidad: { id: "", numeroNombre: "Horario ocupado" } })))
  } catch (error) {
    console.error("Error al obtener calendario de reservas:", error)
    return NextResponse.json(
      { error: "Error al obtener calendario" },
      { status: 500 }
    )
  }
}

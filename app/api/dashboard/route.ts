import { requireRoles } from "@/lib/api"
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { currentRentalWhere, currentOccupancy } from "@/lib/rental-period"
import { dateKey, storedDate, todayInBolivia } from "@/lib/dates"

export async function GET() {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response

    // Estadísticas de unidades
    const residential = await prisma.unidad.findMany({
      where: { tipoUnidad: { not: "AREA_COMUN" } },
      select: { id: true, numeroNombre: true, bloque: true, piso: true, tipoUnidad: true, estado: true, createdAt: true,
        _count: { select: { alquileres: true } }, alquileres: { where: currentRentalWhere(), select: { id: true } } },
    })
    const units = residential.map(({ alquileres, _count, ...unit }) => ({ ...unit,
      estado: currentOccupancy(unit.estado, alquileres.length > 0, _count.alquileres),
    }))
    const totalUnidades = units.length
    const unidadesPorEstado = (["HABITADO_PROPIETARIO", "ALQUILADO", "DESOCUPADO"] as const)
      .map(estado => ({ estado, _count: { estado: units.filter(u => u.estado === estado).length } }))
      .filter(group => group._count.estado > 0)
    const unidadesPorTipo = [...new Set(units.map(u => u.tipoUnidad))]
      .map(tipoUnidad => ({ tipoUnidad, _count: { tipoUnidad: units.filter(u => u.tipoUnidad === tipoUnidad).length } }))
    const unidadesPorBloque = [...new Set(units.map(u => u.bloque))]
      .map(bloque => ({ bloque, _count: { bloque: units.filter(u => u.bloque === bloque).length } }))

    // Estadísticas de propietarios
    const totalPropietarios = await prisma.propietario.count({ where: { activo: true } })

    // Últimas unidades registradas
    const ultimasUnidades = [...units].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 5)

    // Últimos propietarios registrados
    const ultimosPropietarios = await prisma.propietario.findMany({
      where: { activo: true },
      take: 5,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        nombres: true,
        apellidos: true,
        telefono: true,
        tieneWhatsapp: true,
        createdAt: true,
        unidades: {
          where: { vigente: true },
          select: {
            unidad: {
              select: { numeroNombre: true, bloque: true },
            },
          },
        },
      },
    })

    // Calcular ocupación
    const habitadas =
      unidadesPorEstado.find((e: { estado: string; _count: { estado: number } }) => e.estado === "HABITADO_PROPIETARIO")
        ?._count.estado ?? 0
    const alquiladas =
      unidadesPorEstado.find((e: { estado: string; _count: { estado: number } }) => e.estado === "ALQUILADO")?._count.estado ??
      0
    const desocupadas =
      unidadesPorEstado.find((e: { estado: string; _count: { estado: number } }) => e.estado === "DESOCUPADO")?._count.estado ??
      0
    const porcentajeOcupacion =
      totalUnidades > 0
        ? Math.round(((habitadas + alquiladas) / totalUnidades) * 100)
        : 0

    // Reservas Pendientes
    const reservasPendientes = await prisma.reserva.count({
      where: { estado: "PENDIENTE" }
    })

    // Visitantes para hoy
    const hoyInicio = storedDate(todayInBolivia())
    const hoyFin = new Date(hoyInicio.getTime() + 86400000)

    const visitantesHoy = await prisma.visitante.count({
      where: {
        fechaVisita: {
          gte: hoyInicio,
          lt: hoyFin,
        }
      }
    })

    // Comunicados Activos
    const comunicadosActivos = await prisma.comunicado.count({
      where: { activo: true, OR: [{ fechaExpiracion: null }, { fechaExpiracion: { gte: hoyInicio } }] }
    })

    // Gráfico: Visitantes últimos 7 días
    const hace7Dias = new Date(hoyInicio.getTime() - 6 * 86400000)
    
    // Obtener visitantes de los últimos 7 días
    const visitantes7Dias = await prisma.visitante.findMany({
      where: {
        fechaVisita: {
          gte: hace7Dias,
          lt: hoyFin,
        }
      },
      select: {
        fechaVisita: true
      }
    })

    // Agrupar por día para el gráfico
    const visitantesPorDia = Array.from({ length: 7 }).map((_, i) => {
      const fecha = new Date(hace7Dias)
      fecha.setUTCDate(fecha.getUTCDate() + i)
      
      const cantidad = visitantes7Dias.filter(v => {
        return dateKey(v.fechaVisita) === dateKey(fecha)
      }).length

      return {
        // Formato DD/MM
        fecha: `${fecha.getUTCDate().toString().padStart(2, '0')}/${(fecha.getUTCMonth() + 1).toString().padStart(2, '0')}`,
        cantidad
      }
    })

    return NextResponse.json({
      resumen: {
        totalUnidades,
        totalPropietarios,
        habitadas,
        alquiladas,
        desocupadas,
        porcentajeOcupacion,
        reservasPendientes,
        visitantesHoy,
        comunicadosActivos,
      },
      unidadesPorEstado,
      unidadesPorTipo,
      unidadesPorBloque,
      ultimasUnidades,
      ultimosPropietarios,
      visitantesPorDia,
    })
  } catch (error) {
    console.error("Error al obtener estadísticas del dashboard:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error desconocido" },
      { status: 500 }
    )
  }
}

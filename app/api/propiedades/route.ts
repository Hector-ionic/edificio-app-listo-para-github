import { NextResponse } from "next/server"
import { requireRoles, apiError, ApiError } from "@/lib/api"
import { prisma } from "@/lib/prisma"
import { storedDate, isCalendarDate } from "@/lib/dates"
export async function GET(request: Request) {
  try {
    const access = await requireRoles("Admin"); if (access.response) return access.response
    const p = new URL(request.url).searchParams, from = p.get("fechaDesde"), to = p.get("fechaHasta")
    if (from && !isCalendarDate(from) || to && !isCalendarDate(to) || from && to && from > to) throw new ApiError(400, "Revisa el rango de fechas")
    const data = await prisma.historialPropiedad.findMany({ where: {
      ...(p.get("unidadId") ? { unidadId: p.get("unidadId")! } : {}),
      ...(p.get("propietarioId") ? { propietarioId: p.get("propietarioId")! } : {}),
      ...(to ? { fechaDesde: { lte: storedDate(to) } } : {}),
      ...(from ? { OR: [{ fechaHasta: null }, { fechaHasta: { gt: storedDate(from) } }] } : {}),
    }, select: { id: true, fechaDesde: true, fechaHasta: true, motivo: true, propietarioId: true, unidadId: true,
      propietario: { select: { nombres: true, apellidos: true, activo: true } }, unidad: { select: { numeroNombre: true } } },
      orderBy: [{ unidad: { numeroNombre: "asc" } }, { fechaDesde: "asc" }], take: 10001 })
    if (data.length > 10000) throw new ApiError(413, "Acota el historial por fecha o departamento")
    return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) { return apiError(error) }
}

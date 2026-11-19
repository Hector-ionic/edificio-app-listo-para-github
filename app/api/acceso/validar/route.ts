import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { apiError } from "@/lib/api"
import { verifyVisitToken } from "@/lib/qr"
import { dateKey, visitStatus } from "@/lib/dates"
import { rentalContains } from "@/lib/rental-period"
import { todayInBolivia } from "@/lib/dates"

// Consulta pública limitada a quien posee la autorización firmada del visitante.
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams
    const id = params.get("v") ?? ""
    const token = params.get("t") ?? ""
    if (!verifyVisitToken(id, token)) {
      return NextResponse.json({ error: "La autorización no es válida. Solicita un QR nuevo." }, { status: 400 })
    }
    const visit = await prisma.visitante.findUnique({
      where: { id },
      select: { nombres: true, apellidos: true, fechaVisita: true, estado: true, horaDesde: true, horaHasta: true, alquilerId: true,
        alquiler: { select: { fechaInicio: true, fechaFin: true, inquilino: { select: { activo: true } } } },
        unidad: { select: { numeroNombre: true } } },
    })
    if (!visit || dateKey(visit.fechaVisita) !== token.split(".")[0]) {
      return NextResponse.json({ error: "Autorización no encontrada" }, { status: 404 })
    }
    const leaseValid = !visit.alquilerId || (visit.alquiler && visit.alquiler.inquilino.activo &&
      rentalContains(visit.alquiler, todayInBolivia()) && rentalContains(visit.alquiler, visit.fechaVisita))
    return NextResponse.json({
      ...(leaseValid ? visitStatus(visit) : { valid: false, message: "La autorización del residente ya no está vigente. Solicita una nueva autorización." }), visitante: `${visit.nombres} ${visit.apellidos}`.trim(),
      fechaVisita: dateKey(visit.fechaVisita), unidadNumero: visit.unidad.numeroNombre,
    }, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } })
  } catch (error) { return apiError(error) }
}

import type { Prisma } from "@prisma/client"
import { ApiError } from "@/lib/api"
import { storedDate, todayInBolivia } from "@/lib/dates"
import type { ReservaFormData } from "@/types/reserva"

export async function validateReservation(tx: Prisma.TransactionClient, data: ReservaFormData, excludeId?: string) {
  // Cancelar o rechazar una reserva histórica sigue siendo posible.
  if (data.estado === "CANCELADA" || data.estado === "RECHAZADA") return
  if (data.fecha < todayInBolivia()) throw new ApiError(400, "No se puede reservar una fecha pasada")
  const area = await tx.areaComun.findUnique({ where: { id: data.areaComunId } })
  if (!area?.activa) throw new ApiError(400, "El área no está disponible para reservas")
  const minutes = (value: string) => { const [h, m] = value.split(":").map(Number); return h * 60 + m }
  if (minutes(data.horaInicio) < minutes(area.horaInicio) || minutes(data.horaFin) > minutes(area.horaFin)) {
    throw new ApiError(400, `La reserva debe estar entre ${area.horaInicio} y ${area.horaFin}`)
  }
  const reservations = await tx.reserva.findMany({
    where: {
      areaComunId: data.areaComunId,
      fecha: storedDate(data.fecha),
      estado: { in: ["PENDIENTE", "APROBADA"] },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { horaInicio: true, horaFin: true },
  })
  // Las reservas antiguas pueden tener horas como "8:00"; comparar minutos conserva su validez.
  const conflict = reservations.some(reservation =>
    minutes(reservation.horaInicio) < minutes(data.horaFin) && minutes(reservation.horaFin) > minutes(data.horaInicio))
  if (conflict) throw new ApiError(409, "El área ya está reservada en ese horario")
}

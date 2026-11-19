import { z } from "zod"
import { isCalendarDate } from "@/lib/dates"

export const VisitanteSchema = z.object({
  unidadId: z.string().min(1),
  nombres: z.string().trim().min(1).max(150),
  apellidos: z.string().trim().max(150).default(""),
  documentoIdentidad: z.string().trim().max(50).nullable().optional(),
  fechaVisita: z.string().refine(isCalendarDate, "Selecciona una fecha válida"),
  notas: z.string().max(1000).nullable().optional(),
  horaDesde: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/).default("00:00"),
  horaHasta: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/).default("23:59"),
}).refine(v => v.horaHasta >= v.horaDesde, { message: "La hora final debe ser posterior al inicio", path: ["horaHasta"] })

export const EstadoVisitaSchema = z.object({ estado: z.enum(["EN_CURSO", "FINALIZADA", "CANCELADA"]) }).strict()

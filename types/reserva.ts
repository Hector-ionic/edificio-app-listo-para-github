import { z } from "zod"
import { isCalendarDate } from "@/lib/dates"

// Enums
export const EstadoReservaEnum = z.enum([
  "PENDIENTE",
  "APROBADA",
  "RECHAZADA",
  "CANCELADA",
])

// Schema de validación para crear/actualizar Area Comun
export const AreaComunSchema = z.object({
  nombre: z.string().min(1, "El nombre es requerido"),
  descripcion: z.string().optional().nullable(),
  capacidadMax: z.coerce
    .number()
    .int("Debe ser un número entero")
    .positive("La capacidad debe ser mayor a 0"),
  horaInicio: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Formato inválido (HH:mm)"),
  horaFin: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Formato inválido (HH:mm)"),
  activa: z.boolean().default(true),
})

export const AreaComunUpdateSchema = AreaComunSchema.partial().extend({ activa: z.boolean().optional() })

// Schema de validación para crear/actualizar Reserva
const ReservaBaseSchema = z.object({
  areaComunId: z.string().min(1, "El área común es requerida"),
  unidadId: z.string().min(1, "La unidad es requerida"),
  fecha: z.string().refine(isCalendarDate, "La fecha no es válida"),
  horaInicio: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Formato inválido (HH:mm)"),
  horaFin: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Formato inválido (HH:mm)"),
  motivo: z.string().optional().nullable(),
  estado: EstadoReservaEnum.default("PENDIENTE"),
})

export const ReservaSchema = ReservaBaseSchema.refine(data => data.horaFin > data.horaInicio, { path: ["horaFin"], message: "La hora final debe ser posterior al inicio" })
export const ReservaUpdateSchema = ReservaBaseSchema.partial().extend({ estado: EstadoReservaEnum.optional() })

// Tipos TypeScript
export type EstadoReserva = z.infer<typeof EstadoReservaEnum>
export type AreaComunFormData = z.infer<typeof AreaComunSchema>
export type AreaComunUpdateData = z.infer<typeof AreaComunUpdateSchema>
export type ReservaFormData = z.infer<typeof ReservaSchema>
export type ReservaUpdateData = z.infer<typeof ReservaUpdateSchema>

export interface AreaComun extends AreaComunFormData {
  id: string
  createdAt: string
  updatedAt: string
}

export interface Reserva {
  id: string
  areaComunId: string
  unidadId: string
  fecha: string
  horaInicio: string
  horaFin: string
  motivo: string | null
  estado: EstadoReserva
  createdAt: string
  updatedAt: string
  areaComun: {
    nombre: string
  }
  unidad: {
    numeroNombre: string
    bloque: string
  }
}

// Labels en español
export const EstadoReservaLabels: Record<EstadoReserva, string> = {
  PENDIENTE: "Pendiente",
  APROBADA: "Aprobada",
  RECHAZADA: "Rechazada",
  CANCELADA: "Cancelada",
}

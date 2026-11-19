import { z } from "zod"
import { isCalendarDate, todayInBolivia } from "@/lib/dates"

// Enums
export const GeneroEnum = z.enum(["MASCULINO", "FEMENINO", "OTRO"])

// Schema para la relación propietario-unidad
export const PropietarioUnidadSchema = z.object({
  unidadId: z.string().min(1, "La unidad es requerida"),
  cantidadHabitantes: z.coerce
    .number()
    .int("Debe ser un número entero")
    .min(0, "No puede ser negativo"),
  fechaAdquisicion: z.string().refine(isCalendarDate, "Selecciona una fecha válida").refine(v => v <= todayInBolivia(), "La adquisición debe estar registrada a una fecha actual o anterior"),
})

// Schema principal de Propietario
export const PropietarioSchema = z.object({
  nombres: z.string().min(1, "Los nombres son requeridos"),
  apellidos: z.string().min(1, "Los apellidos son requeridos"),
  documentoIdentidad: z
    .string()
    .min(1, "El documento de identidad es requerido"),
  genero: GeneroEnum,
  telefono: z.string().min(1, "El número telefónico es requerido"),
  tieneWhatsapp: z.boolean(),
  email: z.union([z.email(), z.literal("")]).optional(),
  unidades: z
    .array(PropietarioUnidadSchema)
    .max(100).refine(values => new Set(values.map(v => v.unidadId)).size === values.length, "No repitas el mismo departamento"),
})

export const PropietarioUpdateSchema = PropietarioSchema.partial().extend({
  unidades: z.array(PropietarioUnidadSchema).optional(),
})

// Tipos TypeScript
export type Genero = z.infer<typeof GeneroEnum>
export type PropietarioUnidadFormData = z.infer<typeof PropietarioUnidadSchema>
export type PropietarioFormData = z.infer<typeof PropietarioSchema>
export type PropietarioUpdateData = z.infer<typeof PropietarioUpdateSchema>

export interface PropietarioUnidad {
  id: string
  propietarioId: string
  unidadId: string
  cantidadHabitantes: number
  fechaAdquisicion: string
  vigente?: boolean
  fechaBaja?: string | null
  createdAt: string
  updatedAt: string
  unidad?: {
    id: string
    numeroNombre: string
    bloque: string
    piso: string
    tipoUnidad: string
  }
}

export interface Propietario {
  id: string
  nombres: string
  apellidos: string
  documentoIdentidad: string
  genero: Genero
  telefono: string
  tieneWhatsapp: boolean
  activo: boolean
  email?: string | null
  fechaBaja?: string | null
  motivoBaja?: string | null
  createdAt: string
  updatedAt: string
  unidades: PropietarioUnidad[]
}

// Labels en español
export const GeneroLabels: Record<Genero, string> = {
  MASCULINO: "Masculino",
  FEMENINO: "Femenino",
  OTRO: "Otro",
}

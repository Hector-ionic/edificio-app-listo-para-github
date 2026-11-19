import { z } from "zod"
import { isCalendarDate } from "@/lib/dates"

const date = z.string().refine(isCalendarDate, "Ingresa una fecha válida")
export const ResponsableExpensas = z.enum(["PROPIETARIO", "INQUILINO", "COMPARTIDO"])
export const InquilinoSchema = z.object({
  nombres: z.string().trim().min(1).max(100),
  apellidos: z.string().trim().min(1).max(100),
  documentoIdentidad: z.string().trim().min(1).max(40),
  telefono: z.string().trim().min(1).max(40),
  email: z.union([z.email(), z.literal("")]).optional(),
  activo: z.boolean().default(true),
  password: z.string().min(10, "La contraseña inicial debe tener al menos 10 caracteres").max(72).optional(),
})
export const AlquilerSchema = z.object({
  unidadId: z.string().min(1), inquilinoId: z.string().min(1),
  fechaInicio: date, fechaFin: date.nullish(),
  cantidadHabitantes: z.coerce.number().int().min(1).max(30),
  responsableExpensas: ResponsableExpensas,
  acuerdoExpensas: z.string().trim().max(2000).optional(),
}).refine(v => !v.fechaFin || v.fechaFin > v.fechaInicio, { message: "La salida debe ser posterior al ingreso", path: ["fechaFin"] })

export const AlquilerUpdateSchema = z.object({
  fechaFin: date.nullish(), cantidadHabitantes: z.coerce.number().int().min(1).max(30).optional(),
  responsableExpensas: ResponsableExpensas.optional(), acuerdoExpensas: z.string().trim().max(2000).optional(),
}).strict()

export type InquilinoFormData = z.infer<typeof InquilinoSchema>
export type AlquilerFormData = z.infer<typeof AlquilerSchema>
export const ResponsableLabels = { PROPIETARIO: "Propietario", INQUILINO: "Inquilino", COMPARTIDO: "Compartido según acuerdo" }

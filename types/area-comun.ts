import { z } from "zod"

export interface AreaComun {
  id: string
  nombre: string
  descripcion: string | null
  capacidadMax: number
  horaInicio: string
  horaFin: string
  activa: boolean
  createdAt: Date
  updatedAt: Date
}

export const AreaComunSchema = z.object({
  nombre: z.string().min(1, "El nombre es requerido"),
  descripcion: z.string().optional(),
  capacidadMax: z.coerce.number().int().min(1, "La capacidad debe ser mayor a 0"),
  horaInicio: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Formato HH:mm"),
  horaFin: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Formato HH:mm"),
  activa: z.boolean().default(true),
}).refine(data => data.horaFin > data.horaInicio, { path: ["horaFin"], message: "La hora final debe ser posterior al inicio" })

export type AreaComunFormData = z.infer<typeof AreaComunSchema>

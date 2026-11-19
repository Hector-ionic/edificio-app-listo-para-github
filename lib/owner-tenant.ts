import { InquilinoSchema, AlquilerSchema } from "@/types/inquilino"

// El propietario crea su propio registro; nunca vincula a una persona ajena por ID.
export const OwnerTenantSchema = InquilinoSchema.omit({ activo: true }).extend({
  unidadId: AlquilerSchema.shape.unidadId,
  fechaInicio: AlquilerSchema.shape.fechaInicio,
  fechaFin: AlquilerSchema.shape.fechaFin,
  cantidadHabitantes: AlquilerSchema.shape.cantidadHabitantes,
  responsableExpensas: AlquilerSchema.shape.responsableExpensas,
  acuerdoExpensas: AlquilerSchema.shape.acuerdoExpensas,
}).strict().refine(value => !value.fechaFin || value.fechaFin > value.fechaInicio, {
  message: "La salida debe ser posterior al ingreso", path: ["fechaFin"],
})

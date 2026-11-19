import { z } from "zod"

// Enums
export const BloqueEnum = z.enum(["BLOQUE_A", "BLOQUE_B"])
export const PisoEnum = z.enum([
  "SOTANO",
  "PLANTA_BAJA",
  "PISO_1",
  "PISO_2",
  "PISO_3",
  "PISO_4",
  "PISO_5",
  "PISO_6",
  "TERRAZA",
])
export const TipoUnidadEnum = z.enum([
  "DEPARTAMENTO",
  "DUPLEX",
  "ESTUDIO",
  "AREA_COMUN",
])
export const EstadoUnidadEnum = z.enum([
  "HABITADO_PROPIETARIO",
  "ALQUILADO",
  "DESOCUPADO",
])

// Schema de validación para crear/actualizar unidad
export const UnidadSchema = z.object({
  numeroNombre: z.string().min(1, "El número o nombre es requerido"),
  bloque: BloqueEnum,
  piso: PisoEnum,
  tipoUnidad: TipoUnidadEnum,
  superficie: z.coerce
    .number()
    .positive("La superficie debe ser mayor a 0")
    .min(0.01, "La superficie es requerida"),
  dormitorios: z.coerce
    .number()
    .int("Los dormitorios deben ser un número entero")
    .min(0, "Los dormitorios no pueden ser negativos"),
  banos: z.coerce
    .number()
    .int("Los baños deben ser un número entero")
    .min(0, "Los baños no pueden ser negativos"),
  tieneBalcon: z.boolean(),
  tieneTerraza: z.boolean(),
  tieneParqueo: z.boolean(),
  numeroParqueo: z.string().optional().nullable(),
  tieneBaulera: z.boolean(),
  numeroBaulera: z.string().optional().nullable(),
  estado: EstadoUnidadEnum,
  medidorAgua: z.string().optional().nullable(),
  medidorLuz: z.string().optional().nullable(),
  gasDomiciliario: z.boolean(),
})

// Schema para actualización (todos los campos opcionales excepto id)
export const UnidadUpdateSchema = UnidadSchema.partial()

// Tipos TypeScript
export type Bloque = z.infer<typeof BloqueEnum>
export type Piso = z.infer<typeof PisoEnum>
export type TipoUnidad = z.infer<typeof TipoUnidadEnum>
export type EstadoUnidad = z.infer<typeof EstadoUnidadEnum>
export type UnidadFormData = z.infer<typeof UnidadSchema>
export type UnidadUpdateData = z.infer<typeof UnidadUpdateSchema>

// Tipo completo con campos generados por Prisma
export interface Unidad extends UnidadFormData {
  id: string
  createdAt: Date
  updatedAt: Date
  estadoOcupacion?: EstadoUnidad
  alquilerVigente?: { id: string; fechaInicio: string; fechaFin: string | null; inquilino?: { nombres: string; apellidos: string } } | null
  alquilerProgramado?: { id: string; fechaInicio: string; fechaFin: string | null; inquilino?: { nombres: string; apellidos: string } } | null
  faltaRegistrarInquilino?: boolean
}

// Labels en español para los enums
export const BloqueLabels: Record<Bloque, string> = {
  BLOQUE_A: "Bloque A",
  BLOQUE_B: "Bloque B",
}

export const PisoLabels: Record<Piso, string> = {
  SOTANO: "Sótano",
  PLANTA_BAJA: "Planta Baja",
  PISO_1: "Piso 1",
  PISO_2: "Piso 2",
  PISO_3: "Piso 3",
  PISO_4: "Piso 4",
  PISO_5: "Piso 5",
  PISO_6: "Piso 6",
  TERRAZA: "Terraza",
}

export const TipoUnidadLabels: Record<TipoUnidad, string> = {
  DEPARTAMENTO: "Departamento",
  DUPLEX: "Dúplex",
  ESTUDIO: "Estudio",
  AREA_COMUN: "Área Común",
}

export const EstadoUnidadLabels: Record<EstadoUnidad, string> = {
  HABITADO_PROPIETARIO: "Habitado por Propietario",
  ALQUILADO: "Alquilado",
  DESOCUPADO: "Desocupado",
}

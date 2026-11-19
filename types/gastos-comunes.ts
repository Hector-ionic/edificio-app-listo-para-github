import { z } from "zod";
import { PeriodoSchema } from "@/types/finanzas";

export const CATEGORIAS_GASTO = {
  ENERGIA_COMUN: "Electricidad e iluminación común",
  ALUMBRADO_PUBLICO: "Alumbrado público",
  ASCENSOR: "Ascensor",
  LIMPIEZA: "Limpieza",
  SEGURIDAD: "Seguridad y portería",
  MANTENIMIENTO: "Mantenimiento y reparaciones",
  AGUA_COMUN: "Agua de áreas comunes",
  OTROS: "Otros gastos comunes",
} as const;
export const GastoComunSchema = PeriodoSchema.extend({
  categoria: z.enum(Object.keys(CATEGORIAS_GASTO) as [keyof typeof CATEGORIAS_GASTO, ...(keyof typeof CATEGORIAS_GASTO)[]]),
  descripcion: z.string().trim().min(3).max(500),
  monto: z.number().finite().positive().max(100000000).multipleOf(0.01),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value, "Fecha inválida"),
  referencia: z.string().trim().max(200).optional(),
  aprobado: z.boolean(),
}).strict();
export const CoeficienteSchema = z.object({ unidadId: z.string().min(1), coeficienteExpensas: z.number().finite().positive().max(1000000) }).strict();
export type GastoComunRow = z.infer<typeof GastoComunSchema> & { id: string };

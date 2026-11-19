import { z } from "zod";
import { isCalendarDate } from "@/lib/dates";

export const AutomationConfigSchema = z
  .object({
    activa: z.boolean(),
    expensasAutomaticas: z.boolean(),
    diaEmision: z.number().int().min(1).max(28),
    diasVencimiento: z.number().int().min(1).max(60),
    recordatoriosLecturas: z.boolean(),
    recordatoriosPagos: z.boolean(),
    diasAvisoVencimiento: z.number().int().min(0).max(30),
    diasEntreRecordatorios: z.number().int().min(1).max(30),
    reservasAutomaticas: z.boolean(),
    duracionReservaMaxHoras: z.number().int().min(1).max(24),
    avisosReservas: z.boolean(),
    avisosVisitas: z.boolean(),
    mantenimientoAutomatico: z.boolean(),
    informesAutomaticos: z.boolean(),
    respaldosAutomaticos: z.boolean(),
    correoAutomatico: z.boolean(),
    umbralConsumoPorcentaje: z.number().int().min(10).max(500),
  })
  .strict();
export type AutomationSettings = z.infer<typeof AutomationConfigSchema>;
export const DEFAULT_AUTOMATION: AutomationSettings = {
  activa: true,
  expensasAutomaticas: true,
  diaEmision: 1,
  diasVencimiento: 10,
  recordatoriosLecturas: true,
  recordatoriosPagos: true,
  diasAvisoVencimiento: 3,
  diasEntreRecordatorios: 7,
  reservasAutomaticas: true,
  duracionReservaMaxHoras: 4,
  avisosReservas: true,
  avisosVisitas: true,
  mantenimientoAutomatico: true,
  informesAutomaticos: true,
  respaldosAutomaticos: true,
  correoAutomatico: false,
  umbralConsumoPorcentaje: 50,
};
export const DateSchema = z.string().refine(isCalendarDate, "Fecha inválida");
export const PhotoSchema = z
  .string()
  .max(2800000)
  .regex(
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/,
    "Adjunta una foto PNG, JPEG o WebP de hasta 2 MB",
  );
export const PlanSchema = z
  .object({
    equipo: z.string().trim().min(2).max(120),
    descripcion: z.string().trim().min(2).max(2000),
    frecuenciaDias: z.number().int().min(1).max(730),
    proximaFecha: DateSchema,
    responsableId: z.string().min(1).nullable().optional(),
    activo: z.boolean().optional(),
  })
  .strict();
export const IncidentSchema = z
  .object({
    titulo: z.string().trim().min(3).max(150),
    descripcion: z.string().trim().min(5).max(4000),
    categoria: z.enum([
      "AGUA",
      "ELECTRICIDAD",
      "ASCENSOR",
      "SEGURIDAD",
      "LIMPIEZA",
      "OTRO",
    ]),
    prioridad: z.enum(["BAJA", "MEDIA", "ALTA"]).optional(),
    foto: PhotoSchema.nullable().optional(),
  })
  .strict();
export const IncidentUpdateSchema = z
  .object({
    estado: z.enum(["ABIERTA", "EN_PROCESO", "RESUELTA", "CERRADA"]).optional(),
    responsableId: z.string().min(1).nullable().optional(),
    comentario: z.string().trim().min(1).max(2000),
  })
  .strict();
export const BankEntrySchema = z
  .object({
    externoId: z.string().trim().min(1).max(100),
    referencia: z.string().trim().min(1).max(150),
    monto: z.number().positive().max(10000000).multipleOf(0.01),
    fecha: DateSchema,
    moneda: z.literal("BOB"),
  })
  .strict();
export const BankBatchSchema = z
  .object({
    origen: z.string().trim().min(2).max(100),
    movimientos: z.array(BankEntrySchema).min(1).max(2000),
  })
  .strict();

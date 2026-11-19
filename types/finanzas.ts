import { z } from "zod";

export const PeriodoSchema = z.object({
  mes: z.number().int().min(1).max(12),
  anio: z.number().int().min(2020).max(2100),
});
const amount = z.number().finite().min(0).max(100000000).multipleOf(0.01);
export const LecturaAguaSchema = PeriodoSchema.extend({
  unidadId: z.string().min(1),
  lecturaAnterior: z.number().finite().min(0).max(100000000),
  lecturaActual: z.number().finite().min(0).max(100000000),
}).refine((data) => data.lecturaActual >= data.lecturaAnterior, {
  path: ["lecturaActual"],
  message: "La lectura actual no puede ser menor a la anterior",
});
export const ConfiguracionFinancieraSchema = z
  .object({
    tarifaAguaM3: amount,
    cargoFijoAgua: amount,
    montoExpensaBase: amount,
    tarifaConfirmada: z.boolean(),
    fuenteTarifa: z.string().trim().max(300),
    fechaAprobacion: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine(
        (value) =>
          !Number.isNaN(Date.parse(value)) &&
          new Date(value).toISOString().slice(0, 10) === value,
        "Fecha de aprobación inválida",
      ),
  })
  .strict()
  .refine((data) => !data.tarifaConfirmada || data.fuenteTarifa.length > 0, {
    path: ["fuenteTarifa"],
    message: "Indica el respaldo de los importes aprobados por administración",
  });
export const ComprobanteSchema = z
  .object({
    expensaId: z.string().min(1),
    referencia: z.string().trim().max(200).optional(),
    observacion: z.string().trim().max(1000).optional(),
  })
  .strict();
export const RevisionComprobanteSchema = z
  .object({
    id: z.string().min(1),
    estado: z.enum(["ARCHIVADO", "REQUIERE_CORRECCION"]),
    notaRevision: z.string().trim().max(1000),
  })
  .strict()
  .refine(
    (data) =>
      data.estado !== "REQUIERE_CORRECCION" || data.notaRevision.length > 0,
    {
      path: ["notaRevision"],
      message: "Explica qué debe corregirse en el documento",
    },
  );

export interface LecturaAgua {
  id?: string;
  unidadId: string;
  mes: number;
  anio: number;
  lecturaAnterior: number;
  lecturaActual: number;
  consumoM3: number;
  esBorrador?: boolean;
  faltaLecturaAnterior?: boolean;
  unidad: { numeroNombre: string; medidorAgua?: string | null };
}
export interface ComprobanteExpensa {
  id: string;
  expensaId: string;
  usuarioId: string;
  archivoNombre: string;
  archivoTipo: string;
  referencia: string | null;
  observacion: string | null;
  estado: "PENDIENTE_REVISION" | "ARCHIVADO" | "REQUIERE_CORRECCION";
  notaRevision: string | null;
  createdAt: string;
  revisadoEn: string | null;
  usuario?: { nombres: string; apellidos: string };
  expensa?: { mes: number; anio: number; unidad: { numeroNombre: string } };
}
export interface Expensa {
  id: string;
  mes: number;
  anio: number;
  montoAgua: number;
  cargoFijoAgua: number;
  tarifaAguaM3: number | null;
  montoMantenimiento: number;
  montoTotal: number;
  fechaVencimiento: string;
  unidad: {
    numeroNombre: string;
    medidorAgua?: string | null;
    alquileres?: {
      responsableExpensas: string;
      acuerdoExpensas: string | null;
    }[];
  };
  lecturaAgua: LecturaAgua | null;
  comprobantes: ComprobanteExpensa[];
  desglose?: {
    metodo: string;
    conceptos: {
      categoria: string;
      descripcion: string;
      montoEdificio: number;
      montoUnidad: number;
    }[];
  } | null;
}

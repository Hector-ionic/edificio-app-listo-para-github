import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { ApiError } from "@/lib/api";
import { activityBounds } from "@/lib/activity-report";
import { balanceExpense } from "@/lib/estado-cuenta";
import { CATEGORIAS_GASTO } from "@/types/gastos-comunes";

export const ADMIN_REPORTS = {
  expensas: "Expensas, pagos y saldos",
  pagos: "Pagos registrados",
  lecturas: "Lecturas de agua",
  gastos: "Gastos de servicios comunes",
  comprobantes: "Comprobantes recibidos",
  propietarios: "Historial de propietarios",
  reservas: "Reservas de áreas comunes",
  visitas: "Visitas y accesos",
  incidencias: "Incidencias",
  mantenimiento: "Mantenimiento programado",
} as const;

export type AdminReportKind = keyof typeof ADMIN_REPORTS;
export type AdminReport = {
  tipo: AdminReportKind;
  titulo: string;
  fechaDesde: string;
  fechaHasta: string;
  generadoEn: string;
  columnas: string[];
  filas: (string | number)[][];
  resumen: { nombre: string; valor: string | number }[];
  nota: string;
};

const MAX_ROWS = 5000;
const InputSchema = z
  .object({
    tipo: z.enum(
      Object.keys(ADMIN_REPORTS) as unknown as [
        AdminReportKind,
        ...AdminReportKind[],
      ],
    ),
    fechaDesde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    fechaHasta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .refine((value) => value.fechaDesde <= value.fechaHasta, {
    message: "La fecha final debe ser igual o posterior a la inicial.",
    path: ["fechaHasta"],
  });

function assertLimit<T>(rows: T[], reportName: string) {
  if (rows.length > MAX_ROWS) {
    throw new ApiError(
      413,
      `El reporte de ${reportName} supera ${MAX_ROWS} filas. Reduce el rango de fechas.`,
    );
  }
  return rows;
}

function calendarText(value: Date | null | undefined) {
  return value ? value.toISOString().slice(0, 10) : "Sin fecha";
}

function eventDayText(value: Date | null | undefined) {
  if (!value) return "Sin registro";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/La_Paz",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function eventDateTimeText(value: Date | null | undefined) {
  return value
    ? new Intl.DateTimeFormat("es-BO", {
        timeZone: "America/La_Paz",
        dateStyle: "short",
        timeStyle: "short",
      }).format(value)
    : "Sin registro";
}

const bs = (cents: number) => (cents / 100).toFixed(2);

export async function buildAdminReport(
  db: Prisma.TransactionClient,
  params: URLSearchParams,
): Promise<AdminReport> {
  const input = InputSchema.parse({
    tipo: params.get("tipo"),
    fechaDesde: params.get("fechaDesde"),
    fechaHasta: params.get("fechaHasta"),
  });
  const bounds = activityBounds(input.fechaDesde, input.fechaHasta);
  const base = {
    tipo: input.tipo,
    titulo: ADMIN_REPORTS[input.tipo],
    fechaDesde: input.fechaDesde,
    fechaHasta: input.fechaHasta,
    generadoEn: new Date().toISOString(),
  };

  switch (input.tipo) {
    case "expensas": {
      const items = assertLimit(
        await db.expensa.findMany({
          where: { fechaEmision: bounds.instant },
          include: {
            unidad: { select: { numeroNombre: true } },
            pagos: { select: { monto: true, validado: true } },
            registrosPagoExterno: {
              select: { montoCentavos: true, anuladoEn: true },
            },
          },
          orderBy: [{ fechaEmision: "desc" }, { id: "asc" }],
          take: MAX_ROWS + 1,
        }),
        "expensas",
      );
      const data = items.map((item) => ({
        item,
        balance: balanceExpense(item),
      }));
      const total = data.reduce(
        (sum, row) => sum + row.balance.totalCentavos,
        0,
      );
      const paid = data.reduce(
        (sum, row) => sum + row.balance.pagadoCentavos,
        0,
      );
      const balance = data.reduce(
        (sum, row) => sum + row.balance.saldoCentavos,
        0,
      );
      return {
        ...base,
        columnas: [
          "Unidad",
          "Período",
          "Emisión",
          "Vencimiento",
          "Total (Bs)",
          "Pagado (Bs)",
          "Saldo (Bs)",
          "Estado",
        ],
        filas: data.map(({ item, balance }) => [
          item.unidad.numeroNombre,
          `${String(item.mes).padStart(2, "0")}/${item.anio}`,
          eventDayText(item.fechaEmision),
          calendarText(item.fechaVencimiento),
          bs(balance.totalCentavos),
          bs(balance.pagadoCentavos),
          bs(balance.saldoCentavos),
          balance.vencido
            ? "Vencida"
            : balance.estado === "SALDADO"
              ? "Saldada"
              : balance.estado === "PARCIAL"
                ? "Pago parcial"
                : "Pendiente",
        ]),
        resumen: [
          { nombre: "Expensas emitidas", valor: items.length },
          { nombre: "Total calculado (Bs)", valor: bs(total) },
          { nombre: "Pagos registrados (Bs)", valor: bs(paid) },
          { nombre: "Saldo actual (Bs)", valor: bs(balance) },
        ],
        nota: "El saldo se calcula con los pagos registrados en el sistema a la fecha de consulta. El sistema no procesa ni confirma transferencias; administración registra pagos efectuados fuera de la aplicación.",
      };
    }
    case "pagos": {
      const [external, legacy] = await Promise.all([
        db.registroPagoExterno.findMany({
          where: { fechaPago: bounds.calendar },
          include: {
            expensa: {
              include: { unidad: { select: { numeroNombre: true } } },
            },
          },
          orderBy: [{ fechaPago: "desc" }, { createdAt: "desc" }],
          take: MAX_ROWS + 1,
        }),
        db.pago.findMany({
          where: { fechaPago: bounds.instant, validado: true },
          include: {
            expensa: {
              include: { unidad: { select: { numeroNombre: true } } },
            },
          },
          orderBy: { fechaPago: "desc" },
          take: MAX_ROWS + 1,
        }),
      ]);
      assertLimit([...external, ...legacy], "pagos");
      const rows = [
        ...external.map((payment) => ({
          fecha: calendarText(payment.fechaPago),
          unidad: payment.expensa.unidad.numeroNombre,
          periodo: `${String(payment.expensa.mes).padStart(2, "0")}/${payment.expensa.anio}`,
          pagador: payment.pagador,
          monto: payment.montoCentavos,
          referencia: payment.referencia,
          estado: payment.anuladoEn ? "Anulado" : "Registrado",
        })),
        ...legacy.map((payment) => ({
          fecha: eventDayText(payment.fechaPago),
          unidad: payment.expensa.unidad.numeroNombre,
          periodo: `${String(payment.expensa.mes).padStart(2, "0")}/${payment.expensa.anio}`,
          pagador: "Sin dato en el registro histórico",
          monto: Math.round(payment.monto * 100),
          referencia: payment.comprobanteRef || "Sin referencia",
          estado: "Histórico validado",
        })),
      ].sort((a, b) => b.fecha.localeCompare(a.fecha));
      const paid = rows
        .filter((row) => row.estado !== "Anulado")
        .reduce((sum, row) => sum + row.monto, 0);
      return {
        ...base,
        columnas: [
          "Fecha",
          "Unidad",
          "Período",
          "Pagador registrado",
          "Importe (Bs)",
          "Referencia",
          "Estado",
        ],
        filas: rows.map((row) => [
          row.fecha,
          row.unidad,
          row.periodo,
          row.pagador,
          bs(row.monto),
          row.referencia,
          row.estado,
        ]),
        resumen: [
          { nombre: "Registros encontrados", valor: rows.length },
          { nombre: "Importe no anulado (Bs)", valor: bs(paid) },
          {
            nombre: "Registros anulados",
            valor: rows.filter((row) => row.estado === "Anulado").length,
          },
        ],
        nota: "Se incluyen pagos externos registrados por administración y pagos históricos validados. Los registros anulados permanecen visibles para conservar la trazabilidad.",
      };
    }
    case "lecturas": {
      const items = assertLimit(
        await db.lecturaAgua.findMany({
          where: {
            createdAt: bounds.instant,
            unidad: { tipoUnidad: { not: "AREA_COMUN" } },
          },
          include: {
            unidad: { select: { numeroNombre: true, medidorAgua: true } },
          },
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          take: MAX_ROWS + 1,
        }),
        "lecturas",
      );
      const total = items.reduce((sum, item) => sum + item.consumoM3, 0);
      return {
        ...base,
        columnas: [
          "Unidad",
          "Medidor",
          "Período",
          "Lectura anterior (m3)",
          "Lectura actual (m3)",
          "Consumo (m3)",
          "Registrada el",
        ],
        filas: items.map((item) => [
          item.unidad.numeroNombre,
          item.unidad.medidorAgua || "Sin código",
          `${String(item.mes).padStart(2, "0")}/${item.anio}`,
          item.lecturaAnterior,
          item.lecturaActual,
          item.consumoM3,
          eventDayText(item.createdAt),
        ]),
        resumen: [
          { nombre: "Lecturas registradas", valor: items.length },
          {
            nombre: "Consumo sumado (m3)",
            valor: Math.round(total * 1000) / 1000,
          },
        ],
        nota: "El consumo corresponde a la diferencia registrada entre lectura actual y anterior. Este reporte no reemplaza la factura general de agua ni representa un pago.",
      };
    }
    case "gastos": {
      const items = assertLimit(
        await db.gastoComun.findMany({
          where: { fecha: bounds.calendar },
          orderBy: [{ fecha: "desc" }, { categoria: "asc" }, { id: "asc" }],
          take: MAX_ROWS + 1,
        }),
        "gastos comunes",
      );
      const total = items.reduce(
        (sum, item) => sum + Math.round(item.monto * 100),
        0,
      );
      return {
        ...base,
        columnas: [
          "Fecha",
          "Servicio",
          "Descripción",
          "Importe (Bs)",
          "Referencia",
          "Estado",
        ],
        filas: items.map((item) => [
          calendarText(item.fecha),
          CATEGORIAS_GASTO[item.categoria],
          item.descripcion,
          item.monto.toFixed(2),
          item.referencia || "Sin referencia",
          item.aprobado ? "Aprobado" : "Pendiente",
        ]),
        resumen: [
          { nombre: "Gastos registrados", valor: items.length },
          { nombre: "Importe total (Bs)", valor: bs(total) },
          {
            nombre: "Pendientes de aprobación",
            valor: items.filter((item) => !item.aprobado).length,
          },
        ],
        nota: "El importe total reúne gastos registrados en el período, incluidos los que siguen pendientes de aprobación.",
      };
    }
    case "comprobantes": {
      const items = assertLimit(
        await db.comprobanteExpensa.findMany({
          where: { createdAt: bounds.instant },
          include: {
            expensa: {
              include: { unidad: { select: { numeroNombre: true } } },
            },
            usuario: { select: { nombres: true, apellidos: true } },
          },
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          take: MAX_ROWS + 1,
        }),
        "comprobantes",
      );
      return {
        ...base,
        columnas: [
          "Recibido el",
          "Unidad",
          "Período",
          "Residente",
          "Archivo",
          "Tipo",
          "Estado",
          "Referencia",
          "Nota de revisión",
        ],
        filas: items.map((item) => [
          eventDayText(item.createdAt),
          item.expensa.unidad.numeroNombre,
          `${String(item.expensa.mes).padStart(2, "0")}/${item.expensa.anio}`,
          `${item.usuario.nombres} ${item.usuario.apellidos}`,
          item.archivoNombre,
          item.archivoTipo,
          item.estado,
          item.referencia || "Sin referencia",
          item.notaRevision || "",
        ]),
        resumen: [
          { nombre: "Comprobantes recibidos", valor: items.length },
          {
            nombre: "Pendientes de revisión",
            valor: items.filter((item) => item.estado === "PENDIENTE_REVISION")
              .length,
          },
          {
            nombre: "Archivados",
            valor: items.filter((item) => item.estado === "ARCHIVADO").length,
          },
          {
            nombre: "Requieren corrección",
            valor: items.filter((item) => item.estado === "REQUIERE_CORRECCION")
              .length,
          },
        ],
        nota: "Este reporte registra documentos enviados para revisión. Un comprobante recibido o archivado no confirma el pago ni modifica automáticamente el saldo.",
      };
    }
    case "propietarios": {
      const items = assertLimit(
        await db.historialPropiedad.findMany({
          where: {
            fechaDesde: {
              lte: new Date(bounds.calendar.lt.getTime() - 86400000),
            },
            OR: [
              { fechaHasta: null },
              { fechaHasta: { gte: bounds.calendar.gte } },
            ],
          },
          include: {
            unidad: { select: { numeroNombre: true } },
            propietario: {
              select: {
                nombres: true,
                apellidos: true,
                documentoIdentidad: true,
              },
            },
          },
          orderBy: [{ unidad: { numeroNombre: "asc" } }, { fechaDesde: "asc" }],
          take: MAX_ROWS + 1,
        }),
        "historial de propietarios",
      );
      return {
        ...base,
        columnas: [
          "Unidad",
          "Copropietario",
          "Documento",
          "Desde",
          "Hasta",
          "Motivo",
        ],
        filas: items.map((item) => [
          item.unidad.numeroNombre,
          `${item.propietario.nombres} ${item.propietario.apellidos}`,
          item.propietario.documentoIdentidad,
          calendarText(item.fechaDesde),
          calendarText(item.fechaHasta),
          item.motivo || "Sin detalle",
        ]),
        resumen: [
          { nombre: "Registros de titularidad", valor: items.length },
          {
            nombre: "Unidades relacionadas",
            valor: new Set(items.map((item) => item.unidad.numeroNombre)).size,
          },
          {
            nombre: "Propietarios relacionados",
            valor: new Set(items.map((item) => item.propietarioId)).size,
          },
        ],
        nota: "Se muestran períodos de titularidad que se cruzan con el rango consultado. Los registros anteriores se conservan como historial.",
      };
    }
    case "reservas": {
      const items = assertLimit(
        await db.reserva.findMany({
          where: { fecha: bounds.calendar },
          include: {
            unidad: { select: { numeroNombre: true } },
            areaComun: { select: { nombre: true } },
          },
          orderBy: [{ fecha: "desc" }, { horaInicio: "asc" }, { id: "asc" }],
          take: MAX_ROWS + 1,
        }),
        "reservas",
      );
      return {
        ...base,
        columnas: [
          "Fecha",
          "Área común",
          "Unidad",
          "Desde",
          "Hasta",
          "Estado",
          "Motivo",
        ],
        filas: items.map((item) => [
          calendarText(item.fecha),
          item.areaComun.nombre,
          item.unidad.numeroNombre,
          item.horaInicio,
          item.horaFin,
          item.estado,
          item.motivo || "Sin motivo indicado",
        ]),
        resumen: [
          { nombre: "Reservas encontradas", valor: items.length },
          {
            nombre: "Aprobadas",
            valor: items.filter((item) => item.estado === "APROBADA").length,
          },
          {
            nombre: "Pendientes",
            valor: items.filter((item) => item.estado === "PENDIENTE").length,
          },
        ],
        nota: "Se incluyen todos los estados de reserva registrados en el período, no solo las reservas aprobadas.",
      };
    }
    case "visitas": {
      const items = assertLimit(
        await db.visitante.findMany({
          where: { fechaVisita: bounds.calendar },
          include: { unidad: { select: { numeroNombre: true } } },
          orderBy: [
            { fechaVisita: "desc" },
            { horaDesde: "asc" },
            { id: "asc" },
          ],
          take: MAX_ROWS + 1,
        }),
        "visitas",
      );
      return {
        ...base,
        columnas: [
          "Fecha",
          "Visitante",
          "Unidad",
          "Horario autorizado",
          "Entrada",
          "Salida",
          "Estado",
        ],
        filas: items.map((item) => [
          calendarText(item.fechaVisita),
          `${item.nombres} ${item.apellidos}`,
          item.unidad.numeroNombre,
          `${item.horaDesde} a ${item.horaHasta}`,
          eventDateTimeText(item.horaEntrada),
          eventDateTimeText(item.horaSalida),
          item.estado,
        ]),
        resumen: [
          { nombre: "Visitas registradas", valor: items.length },
          {
            nombre: "Ingresos registrados",
            valor: items.filter((item) => item.horaEntrada !== null).length,
          },
          {
            nombre: "Finalizadas",
            valor: items.filter((item) => item.estado === "FINALIZADA").length,
          },
        ],
        nota: "La fecha corresponde al día programado de visita. La entrada y salida se muestran cuando portería las registró.",
      };
    }
    case "incidencias": {
      const items = assertLimit(
        await db.incidencia.findMany({
          where: { createdAt: bounds.instant },
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          take: MAX_ROWS + 1,
        }),
        "incidencias",
      );
      return {
        ...base,
        columnas: [
          "Registrada el",
          "Incidencia",
          "Categoría",
          "Prioridad",
          "Estado",
          "Descripción",
        ],
        filas: items.map((item) => [
          eventDayText(item.createdAt),
          item.titulo,
          item.categoria,
          item.prioridad,
          item.estado,
          item.descripcion,
        ]),
        resumen: [
          { nombre: "Incidencias registradas", valor: items.length },
          {
            nombre: "Abiertas",
            valor: items.filter((item) => item.estado === "ABIERTA").length,
          },
          {
            nombre: "Prioridad alta",
            valor: items.filter((item) => item.prioridad === "ALTA").length,
          },
        ],
        nota: "El reporte refleja el estado actual de cada incidencia creada dentro del rango seleccionado.",
      };
    }
    case "mantenimiento": {
      const items = assertLimit(
        await db.tareaMantenimiento.findMany({
          where: { fechaProgramada: bounds.calendar },
          include: {
            plan: {
              select: { equipo: true, descripcion: true, frecuenciaDias: true },
            },
          },
          orderBy: [{ fechaProgramada: "asc" }, { id: "asc" }],
          take: MAX_ROWS + 1,
        }),
        "mantenimiento",
      );
      return {
        ...base,
        columnas: [
          "Fecha programada",
          "Equipo",
          "Tarea",
          "Frecuencia (días)",
          "Estado",
          "Completada el",
          "Notas",
        ],
        filas: items.map((item) => [
          calendarText(item.fechaProgramada),
          item.plan.equipo,
          item.plan.descripcion,
          item.plan.frecuenciaDias,
          item.estado,
          eventDayText(item.completadaEn),
          item.notas || "",
        ]),
        resumen: [
          { nombre: "Tareas programadas", valor: items.length },
          {
            nombre: "Completadas",
            valor: items.filter((item) => item.estado === "COMPLETADA").length,
          },
          {
            nombre: "Pendientes",
            valor: items.filter((item) => item.estado !== "COMPLETADA").length,
          },
        ],
        nota: "Se muestran tareas cuya fecha programada cae dentro del período seleccionado.",
      };
    }
  }
}

export function adminReportCsv(report: AdminReport) {
  const rows: (string | number)[][] = [
    [report.titulo],
    ["Desde", report.fechaDesde, "Hasta", report.fechaHasta],
    ["Generado", report.generadoEn],
    ...report.resumen.map((item) => [item.nombre, item.valor]),
    [],
    report.columnas,
    ...report.filas,
    [],
    ["Nota", report.nota],
  ];
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((value) => {
            const text = String(value ?? "");
            const safe = /^\s*[=+\-@]|^[\t\r\n]/.test(text) ? `'${text}` : text;
            return `"${safe.replaceAll('"', '""')}"`;
          })
          .join(","),
      )
      .join("\r\n")
  );
}

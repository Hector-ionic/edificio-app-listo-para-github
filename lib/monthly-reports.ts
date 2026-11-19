import { prisma } from "@/lib/prisma";
import { money } from "@/lib/finanzas";
import { storedDate } from "@/lib/dates";
import { CATEGORIAS_GASTO } from "@/types/gastos-comunes";

export async function monthlyReportData(mes: number, anio: number) {
  const start = storedDate(anio + "-" + String(mes).padStart(2, "0") + "-01");
  const end = new Date(Date.UTC(anio, mes, 1));
  const eventStart = new Date(start.getTime() + 4 * 3600000);
  const eventEnd = new Date(end.getTime() + 4 * 3600000);
  const [expenses, readings, common, units, rentals, reservations, maintenance, incidents] = await Promise.all([
    prisma.expensa.findMany({ where: { mes, anio }, include: { comprobantes: { select: { estado: true } }, lecturaAgua: true, unidad: { select: { numeroNombre: true } } }, orderBy: { unidad: { numeroNombre: "asc" } } }),
    prisma.lecturaAgua.findMany({ where: { mes, anio, unidad: { tipoUnidad: { not: "AREA_COMUN" } } } }),
    prisma.gastoComun.findMany({ where: { mes, anio }, orderBy: [{ categoria: "asc" }, { id: "asc" }] }),
    prisma.unidad.findMany({ where: { tipoUnidad: { not: "AREA_COMUN" } }, select: { id: true } }),
    prisma.alquiler.findMany({ where: { fechaInicio: { lt: end }, OR: [{ fechaFin: null }, { fechaFin: { gt: start } }] }, select: { unidadId: true } }),
    prisma.reserva.count({ where: { fecha: { gte: start, lt: end } } }),
    prisma.tareaMantenimiento.count({ where: { completadaEn: { gte: eventStart, lt: eventEnd } } }),
    prisma.incidencia.count({ where: { createdAt: { gte: eventStart, lt: eventEnd } } }),
  ]);
  const documentos = expenses.flatMap(e => e.comprobantes);
  const rows = expenses.map(e => ({
    unidad: e.unidad.numeroNombre, consumoM3: e.lecturaAgua?.consumoM3 ?? null,
    aguaVariable: e.montoAgua, cargoFijoAgua: e.cargoFijoAgua, gastosComunes: e.montoMantenimiento, importeOrientativo: e.montoTotal,
    comprobantes: e.comprobantes.length, archivados: e.comprobantes.filter(c => c.estado === "ARCHIVADO").length,
    pendientesRevision: e.comprobantes.filter(c => c.estado === "PENDIENTE_REVISION").length,
    requierenCorreccion: e.comprobantes.filter(c => c.estado === "REQUIERE_CORRECCION").length, desgloseDisponible: e.desglose !== null,
  }));
  return {
    version: 2, mes, anio,
    alcance: "Importes orientativos y registro documental. Los pagos se realizan fuera del sistema; archivar un comprobante no confirma ni concilia un pago.",
    totalCalculado: money(rows.reduce((s, e) => s + e.importeOrientativo, 0)),
    aguaVariable: money(rows.reduce((s, e) => s + e.aguaVariable, 0)),
    cargosFijosAgua: money(rows.reduce((s, e) => s + e.cargoFijoAgua, 0)),
    gastosDistribuidos: money(rows.reduce((s, e) => s + e.gastosComunes, 0)),
    gastosAprobados: money(common.filter(g => g.aprobado).reduce((s, g) => s + g.monto, 0)),
    gastosPendientes: money(common.filter(g => !g.aprobado).reduce((s, g) => s + g.monto, 0)),
    consumoM3: Math.round(readings.reduce((s, l) => s + l.consumoM3, 0) * 1000) / 1000,
    expensas: expenses.length, unidadesResidenciales: units.length, lecturasRegistradas: readings.length,
    lecturasPendientes: units.filter(u => !readings.some(r => r.unidadId === u.id)).length,
    unidadesConAlquilerEnMes: new Set(rentals.map(r => r.unidadId)).size,
    comprobantes: { recibidos: documentos.length, archivados: documentos.filter(c => c.estado === "ARCHIVADO").length, pendientesRevision: documentos.filter(c => c.estado === "PENDIENTE_REVISION").length, requierenCorreccion: documentos.filter(c => c.estado === "REQUIERE_CORRECCION").length, unidadesSinDocumento: rows.filter(r => !r.comprobantes).length },
    gastos: common.map(g => ({ servicio: CATEGORIAS_GASTO[g.categoria], descripcion: g.descripcion, monto: g.monto, referencia: g.referencia, aprobado: g.aprobado })),
    unidades: rows, reservas: reservations, mantenimientosCompletados: maintenance, incidencias: incidents,
    calculadoEn: new Date().toISOString(),
  };
}
export type MonthlyReportData = Awaited<ReturnType<typeof monthlyReportData>>;
export async function generateMonthlyReport(mes: number, anio: number) {
  const datos = await monthlyReportData(mes, anio);
  return prisma.informeMensual.upsert({ where: { mes_anio: { mes, anio } }, update: { datos }, create: { mes, anio, datos } });
}

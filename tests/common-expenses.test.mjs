import test from "node:test";
import assert from "node:assert/strict";
import { actor, request, modules } from "./helpers.mjs";
const gasto = { mes: 10, anio: 2026, categoria: "ASCENSOR", descripcion: "Mantenimiento mensual", monto: 950.25, fecha: "2026-10-02", referencia: "Recibo 12", aprobado: true };

test("Los gastos comunes exigen administración y datos monetarios válidos", async () => {
  const denied = await actor("Propietario")("app/api/finanzas/gastos/route.ts").POST(request(gasto));
  assert.equal(denied.status, 403);
  for (const changed of [{ monto: -1 }, { monto: 1.005 }, { fecha: "2026-02-30" }, { categoria: "PAGO" }]) {
    assert.equal((await actor()("app/api/finanzas/gastos/route.ts").POST(request({ ...gasto, ...changed }))).status, 400);
  }
});
test("Un gasto aprobado se registra con respaldo y período, sin crear pagos", async () => {
  let created, locked = 0;
  const db = { $queryRaw: async () => { locked++; return []; }, expensa: { count: async () => 0 }, gastoComun: { create: async args => { created = args.data; return { id: "g", ...args.data }; } } };
  const response = await actor("Admin", db)("app/api/finanzas/gastos/route.ts").POST(request(gasto));
  assert.equal(response.status, 201); assert.equal(locked, 1); assert.equal(created.monto, 950.25);
  assert.equal(created.fecha.toISOString(), "2026-10-02T00:00:00.000Z"); assert.equal(created.referencia, "Recibo 12");
});
test("Publicar cálculos bloquea altas, cambios y eliminación de gastos históricos", async () => {
  const db = { $queryRaw: async () => [], expensa: { count: async () => 1 }, gastoComun: { findUnique: async () => ({ id: "g", ...gasto }), create: () => assert.fail("No debe crear"), update: () => assert.fail("No debe editar"), delete: () => assert.fail("No debe borrar") } };
  const routes = actor("Admin", db)("app/api/finanzas/gastos/route.ts");
  assert.equal((await routes.POST(request(gasto))).status, 409);
  assert.equal((await routes.PUT(request({ id: "g", ...gasto }, "PUT"))).status, 409);
  assert.equal((await routes.DELETE(request({ id: "g" }, "DELETE"))).status, 409);
});
test("El reporte mensual cuenta documentos sin interpretarlos como ingresos o saldos", async () => {
  const db = {
    expensa: { findMany: async () => [{ unidad: { numeroNombre: "101" }, lecturaAgua: { consumoM3: 12 }, montoAgua: 36, cargoFijoAgua: 5, montoMantenimiento: 90, montoTotal: 131, desglose: {}, comprobantes: [{ estado: "ARCHIVADO" }, { estado: "PENDIENTE_REVISION" }] }] },
    lecturaAgua: { findMany: async () => [{ unidadId: "u", consumoM3: 12 }] }, gastoComun: { findMany: async () => [{ categoria: "LIMPIEZA", descripcion: "Limpieza", monto: 90, aprobado: true, referencia: "R1" }, { categoria: "ASCENSOR", descripcion: "Revisión", monto: 10, aprobado: false, referencia: null }] },
    unidad: { findMany: async () => [{ id: "u" }, { id: "v" }] }, alquiler: { findMany: async () => [{ unidadId: "u" }, { unidadId: "u" }] }, reserva: { count: async () => 0 }, tareaMantenimiento: { count: async () => 0 }, incidencia: { count: async () => 0 },
  };
  const data = await modules({ "@/lib/prisma": { prisma: db } })("lib/monthly-reports.ts").monthlyReportData(10, 2026);
  assert.equal(data.totalCalculado, 131); assert.equal(data.gastosAprobados, 90); assert.equal(data.gastosPendientes, 10);
  assert.equal(data.comprobantes.archivados, 1); assert.equal(data.comprobantes.pendientesRevision, 1);
  assert.equal(data.lecturasPendientes, 1); assert.equal(data.unidadesConAlquilerEnMes, 1);
  assert.equal(Object.hasOwn(data, "ingresos"), false); assert.equal(Object.hasOwn(data, "saldoPendiente"), false);
});

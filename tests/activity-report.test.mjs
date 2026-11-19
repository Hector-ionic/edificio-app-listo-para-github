import test from "node:test"
import assert from "node:assert/strict"
import { PDFDocument } from "pdf-lib"
import { modules, actor } from "./helpers.mjs"
test("El reporte distingue fechas civiles de eventos horarios y cierra el día de Bolivia a las 04:00 UTC", () => {
  const { activityBounds } = modules()("lib/activity-report.ts")
  const range = activityBounds("2026-10-14", "2026-10-14")
  assert.equal(range.calendar.gte.toISOString(), "2026-10-14T00:00:00.000Z")
  assert.equal(range.instant.gte.toISOString(), "2026-10-14T04:00:00.000Z")
  assert.equal(range.instant.lt.toISOString(), "2026-10-15T04:00:00.000Z")
  assert.throws(() => activityBounds("2026-10-15", "2026-10-14"))
})
test("El reporte conserva importes mensuales completos y genera un PDF válido", async () => {
  const { activityReport, activityPdf } = modules()("lib/activity-report.ts")
  let where
  const counter = { count: async () => 2 }
  const result = await activityReport({ visitante: counter, reserva: counter, incidencia: counter, comprobanteExpensa: counter,
    expensa: { aggregate: async args => { where = args.where; return { _count: { id: 1 }, _sum: { montoTotal: 390.50 } } } } }, "2026-10-14", "2026-10-14")
  assert.equal(where.fechaEmision.gte.toISOString(), "2026-10-14T04:00:00.000Z")
  assert.equal(result.indicadores.at(-1).valor, "390.50")
  assert.match(result.nota, /No representan un consumo diario ni dinero cobrado/)
  assert.equal((await PDFDocument.load(await activityPdf(result))).getPageCount(), 1)
})
test("Actividad y PDF requieren administrador y rechazan rangos inválidos", async () => {
  const url = "http://localhost/api/reportes/actividad?fechaDesde=2026-10-14&fechaHasta=2026-10-14"
  assert.equal((await modules()("app/api/reportes/actividad/route.ts").GET(new Request(url))).status, 401)
  assert.equal((await actor("Propietario")("app/api/reportes/actividad/route.ts").GET(new Request(url))).status, 403)
  assert.equal((await actor("Admin")("app/api/reportes/actividad/route.ts").GET(new Request(url.replace("2026-10-14", "invalid")))).status, 400)
})

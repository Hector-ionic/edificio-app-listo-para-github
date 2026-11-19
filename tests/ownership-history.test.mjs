import test from "node:test"
import assert from "node:assert/strict"
import { modules, actor } from "./helpers.mjs"
import { PGlite } from "@electric-sql/pglite"
import fs from "node:fs"
import path from "node:path"

test("Los períodos diarios, semanales, mensuales y anuales incluyen sus límites de calendario", () => {
  const { reportPeriodRange } = modules()("lib/report-period.ts")
  assert.deepEqual(JSON.parse(JSON.stringify(reportPeriodRange("DIA", "2026-10-14"))), { fechaDesde: "2026-10-14", fechaHasta: "2026-10-14" })
  assert.deepEqual(JSON.parse(JSON.stringify(reportPeriodRange("SEMANA", "2027-01-01"))), { fechaDesde: "2026-12-28", fechaHasta: "2027-01-03" })
  assert.equal(reportPeriodRange("MES", "2024-02-10").fechaHasta, "2024-02-29")
  assert.equal(reportPeriodRange("ANIO", "2026-10-14").fechaDesde, "2026-01-01")
  assert.throws(() => reportPeriodRange("DIA", "2026-02-30"), { name: "RangeError" })
})

test("La migración de propiedad conserva fechas, permite propietarios sucesivos y protege el historial contra borrado", async () => {
  const db = new PGlite()
  const root = path.resolve(import.meta.dirname, "../prisma/migrations")
  const migrations = fs.readdirSync(root).filter(name => /^\d/.test(name)).sort()
  try {
    for (const name of migrations.filter(name => name < "20261014000100")) await db.exec(fs.readFileSync(path.join(root, name, "migration.sql"), "utf8"))
    await db.exec(`INSERT INTO unidades (id,"numeroNombre",bloque,piso,"tipoUnidad",superficie,dormitorios,banos,estado,"updatedAt") VALUES ('u','10 C','BLOQUE_A','PISO_1','DEPARTAMENTO',90,2,1,'DESOCUPADO',NOW());
      INSERT INTO propietarios (id,nombres,apellidos,"documentoIdentidad",genero,telefono,"updatedAt") VALUES ('miguel','Miguel','Prueba','CI-M','MASCULINO','70000000',NOW()),('jose','José','Prueba','CI-J','MASCULINO','70000001',NOW());
      INSERT INTO propietarios_unidades (id,"propietarioId","unidadId","fechaAdquisicion","updatedAt") VALUES ('link','miguel','u','2023-01-01',NOW());`)
    await db.exec(fs.readFileSync(path.join(root, "20261014000100_historial_propiedad", "migration.sql"), "utf8"))
    assert.equal((await db.query(`SELECT "fechaDesde" FROM historial_propiedad`)).rows[0].fechaDesde.toISOString().slice(0, 10), "2023-01-01")
    await db.exec(`UPDATE historial_propiedad SET "fechaHasta"='2026-10-14' WHERE "propietarioId"='miguel';
      UPDATE propietarios_unidades SET vigente=false,"fechaBaja"='2026-10-14' WHERE id='link';
      INSERT INTO historial_propiedad (id,"propietarioId","unidadId","fechaDesde") VALUES ('new','jose','u','2026-10-14');
      UPDATE propietarios SET activo=false,"fechaBaja"='2026-10-14' WHERE id='miguel';`)
    assert.equal((await db.query(`SELECT count(*)::int AS n FROM historial_propiedad`)).rows[0].n, 2)
    assert.equal((await db.query(`SELECT count(*)::int AS n FROM propietarios`)).rows[0].n, 2)
    await assert.rejects(db.exec(`DELETE FROM propietarios WHERE id='miguel'`), { code: "23503" })
    await assert.rejects(db.exec(`UPDATE historial_propiedad SET "fechaHasta"='2022-01-01' WHERE "propietarioId"='miguel'`), { code: "23514" })
  } finally { await db.close() }
})

test("Dar de baja exige sesión y la eliminación de propietarios queda deshabilitada", async () => {
  for (const file of ["app/api/propietarios/[id]/baja/route.ts", "app/api/inquilinos/[id]/baja/route.ts", "app/api/unidades/[id]/propiedad/route.ts"]) {
    assert.equal((await modules()(file).POST(new Request("http://localhost/api/test", { method: "POST" }), { params: Promise.resolve({ id: "x" }) })).status, 401)
  }
  assert.equal((await actor("Admin")("app/api/propietarios/[id]/route.ts").DELETE()).status, 405)
})

test("La transferencia real cierra al vendedor, abre al comprador y no cambia alquileres ni otros copropietarios", async () => {
  const links = new Map([["miguel", { id: "old", vigente: true, fechaAdquisicion: new Date("2023-01-01"), cantidadHabitantes: 2 }], ["copropietario", { id: "other", vigente: true }]])
  const history = [{ propietarioId: "miguel", fechaDesde: new Date("2023-01-01"), fechaHasta: null }]
  const events = []
  const db = {
    $queryRaw: async () => [{ id: "u" }],
    propietario: { findUnique: async () => ({ activo: true }) },
    propietarioUnidad: {
      findUnique: async args => links.get(args.where.propietarioId_unidadId.propietarioId),
      update: async args => { const row = [...links.values()].find(row => row.id === args.where.id); Object.assign(row, args.data); return row },
      upsert: async args => { const owner = args.where.propietarioId_unidadId.propietarioId; const row = links.get(owner); const result = row ? Object.assign(row, args.update) : { ...args.create, vigente: true }; links.set(owner, result); return result },
    },
    historialPropiedad: { updateMany: async args => { history.filter(row => row.propietarioId === args.where.propietarioId && !row.fechaHasta).forEach(row => Object.assign(row, args.data)) }, create: async args => history.push({ ...args.data, fechaHasta: null }) },
    eventoAuditoria: { create: async args => events.push(args.data) },
    alquiler: new Proxy({}, { get() { throw new Error("La venta no debe tocar el alquiler") } }),
  }
  const { transferOwnership } = modules()("lib/ownership.ts")
  await transferOwnership(db, "u", { vendedorId: "miguel", compradorId: "jose", fecha: "2026-10-14", motivo: "Venta registrada" }, "admin")
  assert.equal(links.get("miguel").vigente, false)
  assert.equal(links.get("jose").vigente, true)
  assert.equal(links.get("copropietario").vigente, true)
  assert.equal(history.length, 2)
  assert.equal(history[0].fechaHasta.toISOString().slice(0, 10), "2026-10-14")
  assert.equal(events[0].accion, "PROPIEDAD_TRANSFERIDA")
})

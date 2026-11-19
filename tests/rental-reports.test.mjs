import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import fs from "node:fs/promises"
import path from "node:path"
import { createRequire } from "node:module"
import ts from "typescript"
import bcrypt from "bcryptjs"
import { PGlite } from "@electric-sql/pglite"
import { PDFDocument, PDFArray, PDFName, decodePDFRawStream } from "pdf-lib"
import { actor, modules, request } from "./helpers.mjs"

const plain = value => JSON.parse(JSON.stringify(value))
const day = value => new Date(`${value}T00:00:00Z`)
const owner = { id: "owner", nombres: "José", apellidos: "Muñoz" }
const ownerAccount = { id: "user", activo: true, propietarioId: "owner", inquilinoId: null, rol: { nombre: "PROPIETARIO" } }
const tenantAccount = { id: "user", activo: true, propietarioId: null, inquilinoId: "tenant", rol: { nombre: "INQUILINO" } }
const unit = { id: "u", numeroNombre: "DEMO 101", historialPropiedad: [{ fechaDesde: day("2020-01-01"), fechaHasta: null, propietario: owner }], propietarios: [{ propietario: owner }] }
const rental = { id: "a", unidadId: "u", fechaInicio: day("2026-01-01"), fechaFin: day("2026-02-01"), cantidadHabitantes: 2,
  responsableExpensas: "INQUILINO", acuerdoExpensas: null, unidad: unit, inquilino: { id: "tenant", nombres: "María", apellidos: "Pérez" } }
const body = { nombres: "María", apellidos: "Pérez", documentoIdentidad: "CI-DEMO", telefono: "70000000", unidadId: "u",
  fechaInicio: "2099-01-01", fechaFin: "2099-02-01", cantidadHabitantes: 2, responsableExpensas: "INQUILINO" }
const writeRequest = (data, method = "POST", origin = "https://portal.example.test", contentType = "application/json") => new Request("https://portal.example.test/api/test", {
  method, headers: { "Origin": origin, "Content-Type": contentType }, body: JSON.stringify(data),
})

test("Alquileres históricos propios siguen disponibles al inquilino activo sin vigencia y conservan el filtro obligatorio", async () => {
  let where
  const route = actor("Inquilino", { usuario: { findUnique: async () => tenantAccount }, alquiler: { findMany: async args => { where = args.where; return [rental] }, findFirst: async () => { throw Error("No se amplía requireRoles") } } })("app/api/alquileres/route.ts")
  const response = await route.GET()
  assert.equal(response.status, 200)
  assert.deepEqual(plain(where), { inquilinoId: "tenant" })
  assert.match(response.headers.get("cache-control"), /no-store/)
})

test("Lectura de alquileres rechaza cuenta inactiva, sin sesión, rol desconocido y Guardia", async () => {
  assert.equal((await modules()("app/api/alquileres/route.ts").GET()).status, 401)
  for (const [role, account, status] of [
    ["Propietario", { ...ownerAccount, activo: false }, 401], ["Guardia", { ...ownerAccount, rol: { nombre: "GUARDIA" } }, 403],
    ["Otro", { ...ownerAccount, rol: { nombre: "DESCONOCIDO" } }, 403], ["Inquilino", { ...tenantAccount, inquilinoId: null }, 403],
  ]) {
    const route = actor(role, { usuario: { findUnique: async () => account } })("app/api/alquileres/route.ts")
    assert.equal((await route.GET()).status, status)
  }
})

test("Propietario sólo consulta contratos de sus unidades; Admin mantiene consulta completa", async () => {
  for (const role of ["Admin", "Propietario"]) {
    let where
    const response = await actor(role, { alquiler: { findMany: async args => { where = args.where; return [] } } })("app/api/alquileres/route.ts").GET()
    assert.equal(response.status, 200)
    assert.deepEqual(plain(where), role === "Admin" ? {} : { unidad: { propietarios: { some: { propietarioId: "owner", vigente: true } } } })
  }
})

test("Los filtros ajenos se intersectan con el alcance propio sin reemplazarlo", () => {
  const { rentalReportWhere } = modules()("lib/rental-reports.ts")
  for (const user of [{ ...ownerAccount, role: "Propietario" }, { ...tenantAccount, role: "Inquilino" }]) {
    const result = plain(rentalReportWhere(user, { unidadId: "foreign", copropietarioId: "foreign-owner", busqueda: "ajeno", fechaDesde: "2026-01-01", fechaHasta: "2026-02-01", estado: "VIGENTE" }, "2026-01-10"))
    assert.deepEqual(result.AND[0], user.role === "Propietario" ? { unidad: { propietarios: { some: { propietarioId: "owner", vigente: true } } } } : { inquilinoId: "tenant" })
    assert.deepEqual(result.AND[1], { unidadId: "foreign" })
    assert.deepEqual(result.AND[2], { unidad: { propietarios: { some: { propietarioId: "foreign-owner" } } } })
    assert.equal(result.AND.at(-2).OR[1].fechaFin.gt, "2026-01-01T00:00:00.000Z")
    assert.ok(result.AND.at(-1).OR.every(condition => !condition.documentoIdentidad))
  }
})

test("Estado y duración usan salida exclusiva, contratos abiertos, futuros y corte del calendario de Bolivia", async () => {
  const { rentalStatus, rentalDuration, rentalReportData } = modules()("lib/rental-reports.ts")
  assert.equal(rentalStatus(rental, "2026-01-31"), "VIGENTE")
  assert.equal(rentalStatus(rental, "2026-02-01"), "FINALIZADO")
  assert.deepEqual(plain(rentalDuration(rental, "2026-01-10")), { duracionDias: 31, duracionTranscurridaDias: 9 })
  assert.deepEqual(plain(rentalDuration({ fechaInicio: "2099-01-01", fechaFin: null }, "2026-01-10")), { duracionDias: null, duracionTranscurridaDias: 0 })
  const report = await rentalReportData({ alquiler: { findMany: async () => [rental] }, unidad: { findMany: async () => [unit, { ...unit, id: "vacant", numeroNombre: "DEMO libre" }] } },
    { ...ownerAccount, role: "Propietario" }, new URLSearchParams(), new Date("2026-02-01T02:00:00Z"))
  assert.equal(report.fechaCorte, "2026-01-31")
  assert.equal(report.alquileres[0].estado, "VIGENTE")
  assert.equal(report.opciones.unidades.length, 2)
  assert.equal(report.resumen.unidades, 1)
  assert.ok(!JSON.stringify(report).includes("documentoIdentidad"))
})

test("Reporte JSON, CSV y PDF consultan exactamente los mismos filtros autorizados y evitan cache", async () => {
  const selectors = []
  for (const format of ["json", "csv", "pdf"]) {
    const load = modules({ "@/lib/auth": { auth: async () => ({ user: { id: "user" } }) },
      "@/lib/prisma": { prisma: { usuario: { findUnique: async () => tenantAccount },
        alquiler: { findMany: async args => { selectors.push(plain(args.where)); return [rental] } }, unidad: { findMany: async () => [unit] } } },
      "@/lib/rental-report-pdf": { renderRentalReportPdf: async report => { assert.equal(report.alquileres[0].id, "a"); return Buffer.from("%PDF-TEST") } },
    })
    const response = await load("app/api/reportes/alquileres/route.ts").GET(request({}, "GET", `https://portal.example.test/api/reportes/alquileres?estado=FINALIZADO&unidadId=u&fechaDesde=2026-01-01&fechaHasta=2026-02-01&formato=${format}`))
    assert.equal(response.status, 200)
    assert.equal(response.headers.get("cache-control"), "private, no-store")
    assert.equal(response.headers.get("x-content-type-options"), "nosniff")
    if (format !== "json") assert.match(response.headers.get("content-disposition"), new RegExp(`\\.${format}"$`))
  }
  assert.deepEqual(selectors[0], selectors[1])
  assert.deepEqual(selectors[0], selectors[2])
  assert.equal(selectors[0].AND[0].inquilinoId, "tenant")
})

test("Reporte valida fechas, estados y formato antes de consultar y deniega a Guardia", async () => {
  const route = actor("Admin")("app/api/reportes/alquileres/route.ts")
  for (const query of ["fechaDesde=2026-02-30", "fechaDesde=2026-03-01&fechaHasta=2026-01-01", "estado=OTRO", "formato=html"]) {
    assert.equal((await route.GET(request({}, "GET", "https://portal.example.test/api/reportes/alquileres?" + query))).status, 400)
  }
  assert.equal((await actor("Guardia")("app/api/reportes/alquileres/route.ts").GET(request({}, "GET"))).status, 403)
})

test("CSV neutraliza fórmulas, espacios, tabulaciones y saltos, y escapa comillas", () => {
  const { rentalReportCsv } = modules()("lib/rental-reports.ts")
  for (const value of ["=SUM(1,2)", "+cmd", "-1+2", "@SUM(1)", "\t=bad", "\n=bad", "  =bad"]) {
    const csv = rentalReportCsv({ fechaCorte: "2026-01-01", filtros: {}, alquileres: [{ copropietarios: [{ nombres: value, apellidos: "" }], unidad: { numeroNombre: 'A "DEMO"' }, inquilino: { nombres: "Prueba", apellidos: "" }, fechaInicio: "2026-01-01", fechaFin: null, duracionDias: null, duracionTranscurridaDias: 1, estado: "VIGENTE" }] })
    assert.ok(csv.includes('"\'' + value))
    assert.ok(csv.includes('"A ""DEMO"""'))
    assert.ok(csv.startsWith("\uFEFF"))
  }
})

test("Owner POST rechaza tenant conocido, origen externo y cuerpo no JSON sin escrituras", async () => {
  const route = actor("Propietario")("app/api/propietario/inquilinos/route.ts")
  assert.equal((await route.POST(writeRequest({ ...body, inquilinoId: "foreign" }))).status, 400)
  assert.equal((await route.POST(writeRequest(body, "POST", "https://foreign.example.test"))).status, 403)
  assert.equal((await route.POST(writeRequest(body, "POST", "https://portal.example.test", "text/plain"))).status, 415)
  assert.equal((await route.POST(request(body))).status, 403)
})

test("Owner POST comprueba pertenencia y solapamiento antes de crear una persona o cuenta", async () => {
  for (const isMine of [false, true]) {
    let wrote = false
    const db = { $queryRaw: async () => [{ id: "u" }], propietarioUnidad: { findUnique: async () => isMine ? { id: "link" } : null },
      unidad: { findUnique: async () => ({ tipoUnidad: "DEPARTAMENTO" }) }, alquiler: { findMany: async () => [{ fechaInicio: day("2098-01-01"), fechaFin: null }] },
      rol: { upsert: async () => { wrote = true } }, inquilino: { create: async () => { wrote = true } } }
    const response = await actor("Propietario", db)("app/api/propietario/inquilinos/route.ts").POST(writeRequest(body))
    assert.equal(response.status, isMine ? 409 : 403)
    assert.equal(wrote, false)
  }
})

test("Owner PATCH sólo modifica contrato propio y conserva cancelación, sincronización y auditoría", async () => {
  for (const mine of [false, true]) {
    const events = []
    const db = { $queryRaw: async () => [], propietarioUnidad: { findUnique: async () => mine ? { id: "link" } : null },
      alquiler: { findUnique: async () => ({ ...rental, fechaInicio: day("2020-01-01"), fechaFin: null }), findMany: async () => [], findFirst: async () => null,
        update: async ({ data }) => { events.push("alquiler"); return { id: "a", ...data } } },
      visitante: { updateMany: async () => events.push("visitas") }, reserva: { updateMany: async () => events.push("reservas") },
      unidad: { findUnique: async () => ({ estado: "ALQUILADO" }), update: async () => events.push("unidad") }, eventoAuditoria: { create: async () => events.push("auditoría") } }
    const response = await actor("Propietario", db)("app/api/alquileres/[id]/route.ts").PATCH(writeRequest({ fechaFin: "2020-02-01" }, "PATCH"), { params: Promise.resolve({ id: "a" }) })
    assert.equal(response.status, mine ? 200 : 403)
    assert.deepEqual(events, mine ? ["alquiler", "visitas", "reservas", "unidad", "auditoría"] : [])
  }
})

test("Owner GET inquilinos limita personas y alquileres a sus propias unidades sin exportar claves", async () => {
  let query
  const response = await actor("Propietario", { inquilino: { findMany: async args => { query = args; return [] } } })("app/api/propietario/inquilinos/route.ts").GET()
  assert.equal(response.status, 200)
  assert.deepEqual(plain(query.where.alquileres.some), plain(query.select.alquileres.where))
  assert.equal(query.where.alquileres.some.unidad.propietarios.some.propietarioId, "owner")
  assert.ok(!JSON.stringify(query.select).includes("password"))
})

test("Transacción real PGlite revierte persona, cuenta, alquiler, ocupación y auditoría si falla el registro final", async () => {
  const db = new PGlite()
  try {
    await db.exec(`CREATE TABLE unidades(id text PRIMARY KEY, estado text); INSERT INTO unidades VALUES('u','DESOCUPADO');
      CREATE TABLE links(id text PRIMARY KEY, propietario text, unidad text); INSERT INTO links VALUES('link','owner','u');
      CREATE TABLE roles(id text PRIMARY KEY,nombre text UNIQUE); CREATE TABLE tenants(id text PRIMARY KEY, documento text UNIQUE);
      CREATE TABLE accounts(id text PRIMARY KEY,tenant text REFERENCES tenants(id),password text); CREATE TABLE rentals(id text PRIMARY KEY,unit text REFERENCES unidades(id),tenant text REFERENCES tenants(id),startdate timestamptz,enddate timestamptz);
      CREATE TABLE audits(id serial PRIMARY KEY,accion text);`)
    let failAudit = true, capturedPassword, generatedPassword
    function adapter(tx) { return {
      $queryRaw: async (_sql, id) => (await tx.query("SELECT id FROM unidades WHERE id=$1 FOR UPDATE", [id])).rows,
      propietarioUnidad: { findUnique: async ({ where }) => (await tx.query("SELECT id FROM links WHERE propietario=$1 AND unidad=$2", [where.propietarioId_unidadId.propietarioId, where.propietarioId_unidadId.unidadId])).rows[0] },
      unidad: { findUnique: async () => ({ tipoUnidad: "DEPARTAMENTO", ...(await tx.query("SELECT estado FROM unidades WHERE id='u'")).rows[0] }), update: async ({ data }) => tx.query("UPDATE unidades SET estado=$1 WHERE id='u'", [data.estado]) },
      rol: { upsert: async () => { await tx.query("INSERT INTO roles VALUES('role','INQUILINO') ON CONFLICT DO NOTHING"); return { id: "role" } } },
      inquilino: { create: async ({ data }) => { capturedPassword = data.usuario.create.password; await tx.query("INSERT INTO tenants VALUES('tenant',$1)", [data.documentoIdentidad]); await tx.query("INSERT INTO accounts VALUES('account','tenant',$1)", [capturedPassword]); return { id: "tenant", ...body, usuario: { id: "account", email: data.usuario.create.email, activo: true } } } },
      alquiler: { findMany: async () => (await tx.query('SELECT id,startdate AS "fechaInicio",enddate AS "fechaFin" FROM rentals')).rows,
        findFirst: async () => ({ id: "a" }), create: async ({ data }) => { await tx.query("INSERT INTO rentals VALUES('a',$1,$2,$3,$4)", [data.unidadId, data.inquilinoId, data.fechaInicio, data.fechaFin]); return { id: "a", ...data } } },
      eventoAuditoria: { create: async ({ data }) => { await tx.query("INSERT INTO audits(accion) VALUES($1)", [data.accion]); if (failAudit) throw { code: "P2003" }; return data } },
    } }
    const load = modules({ "@/lib/auth": { auth: async () => ({ user: { id: "user" } }) }, "@/lib/prisma": { prisma: {
      usuario: { findUnique: async () => ownerAccount }, $transaction: async (fn, options) => { assert.equal(options.isolationLevel, "Serializable"); return db.transaction(tx => fn(adapter(tx))) },
    } } })
    const route = load("app/api/propietario/inquilinos/route.ts")
    assert.equal((await route.POST(writeRequest(body))).status, 409)
    for (const table of ["tenants", "accounts", "rentals", "audits", "roles"]) assert.equal((await db.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n, 0)
    assert.equal((await db.query("SELECT estado FROM unidades")).rows[0].estado, "DESOCUPADO")
    failAudit = false
    const response = await route.POST(writeRequest(body))
    assert.equal(response.status, 201)
    const result = await response.json()
    generatedPassword = result.passwordInicial
    assert.ok(generatedPassword.length >= 10)
    assert.equal(await bcrypt.compare(generatedPassword, capturedPassword), true)
    assert.equal(await bcrypt.compare(body.documentoIdentidad, capturedPassword), false)
    assert.ok(!JSON.stringify(result).includes(capturedPassword))
    assert.equal((await db.query("SELECT count(*)::int AS n FROM audits")).rows[0].n, 2)
    assert.equal(response.headers.get("cache-control"), "private, no-store")
  } finally { await db.close() }
})

const dependency = createRequire(import.meta.url)
const pdfModule = { exports: {} }
const source = ts.transpileModule(readFileSync(path.resolve(import.meta.dirname, "../lib/rental-report-pdf.ts"), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText
const safeModules = modules()
new Function("module", "exports", "require", source)(pdfModule, pdfModule.exports, name => name.startsWith("@/") ? safeModules(name.slice(2) + ".ts") : dependency(name))
const render = pdfModule.exports.renderRentalReportPdf
function pdfFixture(count = 2) {
  return { fechaCorte: "2026-01-31", filtros: { busqueda: "DEMO" }, resumen: { totalAlquileres: count, vigentes: count, programados: 0, finalizados: 0, unidades: count, copropietarios: 1 },
    opciones: { unidades: [], copropietarios: [] }, alquileres: Array.from({ length: count }, (_, i) => ({ ...rental, id: "a" + i, unidadId: "u" + i, unidad: { id: "u" + i, numeroNombre: "DEMO " + i },
      copropietarios: [owner], fechaInicio: "2026-01-01", fechaFin: "2026-02-01", duracionDias: 31, duracionTranscurridaDias: 30, estado: "VIGENTE" })) }
}
async function inspectPdf(bytes) {
  const pdf = await PDFDocument.load(bytes)
  const pages = pdf.getPages().map(page => {
    const contents = page.node.Contents()
    const streams = contents instanceof PDFArray ? contents.asArray().map(reference => pdf.context.lookup(reference)) : [contents]
    const operators = streams.map(stream => Buffer.from(decodePDFRawStream(stream).decode()).toString()).join("\n")
    const text = [...operators.matchAll(/<([0-9a-f]+)>\s*Tj/gi)].map(match => Buffer.from(match[1], "hex").toString("latin1")).join("\n")
    return { text, operators, width: page.getWidth(), height: page.getHeight() }
  })
  return { pdf, pages, text: pages.map(page => page.text).join("\n") }
}

test("PDF auténtico contiene nombres, departamento, fechas, duración y criterio al corte sin datos de cuenta", async () => {
  const bytes = await render(pdfFixture())
  assert.equal(Buffer.from(bytes).subarray(0, 5).toString(), "%PDF-")
  const { pdf, text, pages } = await inspectPdf(bytes)
  for (const value of ["José Muñoz", "María Pérez", "DEMO 0", "2026-01-01", "2026-02-01", "VIGENTE", "exclusiva", "transcurridos", "Corte 2026-01-31"]) assert.ok(text.includes(value), value)
  assert.ok(!text.includes("CI-DEMO") && !text.includes("password"))
  assert.equal(pdf.catalog.get(PDFName.of("OpenAction")), undefined)
  assert.equal(pages[0].width, 841.89)
})

test("PDF multipágina conserva filas largas y encabezados con acentos y caracteres fuera de WinAnsi", async () => {
  const data = pdfFixture(65)
  data.alquileres[0].copropietarios = [{ id: "long", nombres: "Árbol 中文 😀 " + "Copropietario DEMO ".repeat(300), apellidos: "FIN-DE-PROPIETARIO" }]
  const { pages, text } = await inspectPdf(await render(data))
  assert.ok(pages.length >= 5)
  assert.ok(text.includes("Árbol") && text.includes("FIN-DE-PROPIETARIO") && text.includes("DEMO 64"))
  for (const [i, page] of pages.entries()) {
    assert.ok(page.text.includes("Copropietarios") && page.text.includes("Departamento"))
    assert.ok(page.text.includes(`Página ${i + 1} de ${pages.length}`))
    for (const match of page.operators.matchAll(/1 0 0 1 ([\d.\-]+) ([\d.\-]+) Tm/g)) {
      assert.ok(Number(match[1]) >= 36 && Number(match[1]) <= 806)
      assert.ok(Number(match[2]) >= 20 && Number(match[2]) <= 570)
    }
  }
})

if (process.env.RENTAL_PDF_QA_DIR) {
  const dir = path.resolve(process.env.RENTAL_PDF_QA_DIR)
  await fs.mkdir(dir, { recursive: true })
  await fs.writeFile(path.join(dir, "alquileres-demo.pdf"), await render(pdfFixture(5)))
  const stress = pdfFixture(50)
  stress.alquileres[0].copropietarios = [{ id: "long", nombres: "Árbol " + "Copropietario DEMO ".repeat(300), apellidos: "FIN-DE-PROPIETARIO" }]
  await fs.writeFile(path.join(dir, "alquileres-multipagina.pdf"), await render(stress))
}

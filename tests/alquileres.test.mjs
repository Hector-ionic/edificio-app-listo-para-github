import test from "node:test"
import assert from "node:assert/strict"
import { actor, modules, request } from "./helpers.mjs"

const plain = value => JSON.parse(JSON.stringify(value))
const day = value => new Date(`${value}T00:00:00Z`)
const period = (start, end = null) => ({ fechaInicio: day(start), fechaFin: end ? day(end) : null })
const futureInput = { unidadId: "u", inquilinoId: "tenant", fechaInicio: "2099-01-01", fechaFin: "2099-02-01", cantidadHabitantes: 2, responsableExpensas: "INQUILINO", acuerdoExpensas: "Según contrato informado" }
const tenantAccount = { id: "user", activo: true, propietarioId: null, inquilinoId: "tenant", rol: { nombre: "INQUILINO" } }

test("El alquiler termina al comenzar la fecha de salida y permite ocupación contigua", () => {
  const { rentalContains, rentalPeriodsOverlap } = modules()("lib/rental-period.ts")
  const a = period("2026-01-01", "2026-02-01")
  assert.equal(rentalContains(a, "2026-01-31"), true)
  assert.equal(rentalContains(a, "2026-02-01"), false)
  assert.equal(rentalContains(a, "2025-12-31"), false)
  assert.equal(rentalPeriodsOverlap(a, period("2026-02-01", "2026-03-01")), false)
  assert.equal(rentalPeriodsOverlap(a, period("2026-01-31", "2026-03-01")), true)
  assert.equal(rentalPeriodsOverlap(period("2026-01-01"), period("2028-01-01")), true)
})

test("La vigencia cambia según el calendario boliviano y no a medianoche UTC", () => {
  const { currentRentalWhere } = modules()("lib/rental-period.ts")
  assert.equal(currentRentalWhere(new Date("2026-02-01T02:00:00Z")).fechaInicio.lte.toISOString(), "2026-01-31T00:00:00.000Z")
  assert.equal(currentRentalWhere(new Date("2026-02-01T04:00:00Z")).fechaInicio.lte.toISOString(), "2026-02-01T00:00:00.000Z")
})

test("La ocupación visible distingue alquilado actual, contrato futuro y registro incompleto", () => {
  const { currentOccupancy } = modules()("lib/rental-period.ts")
  assert.equal(currentOccupancy("DESOCUPADO", true, 1), "ALQUILADO")
  assert.equal(currentOccupancy("ALQUILADO", false, 1), "DESOCUPADO")
  assert.equal(currentOccupancy("HABITADO_PROPIETARIO", false, 1), "HABITADO_PROPIETARIO")
  assert.equal(currentOccupancy("ALQUILADO", false, 0), "ALQUILADO")
})

test("Las fechas inexistentes y las salidas anteriores se rechazan en el formulario y la API", () => {
  const { AlquilerSchema } = modules()("types/inquilino.ts")
  assert.equal(AlquilerSchema.safeParse(futureInput).success, true)
  assert.equal(AlquilerSchema.safeParse({ ...futureInput, fechaInicio: "2099-02-30" }).success, false)
  assert.equal(AlquilerSchema.safeParse({ ...futureInput, fechaFin: "2099-01-01" }).success, false)
})

test("Un inquilino no puede acceder a otra unidad ni autorizar fechas fuera de su alquiler", () => {
  const { assertResidentUnit } = modules()("lib/resident-access.ts")
  const context = { usuarioId: "user", role: "Inquilino", units: [{ unidadId: "u", alquilerId: "a", ...period("2026-01-15", "2026-02-01") }] }
  assert.equal(assertResidentUnit(context, "u", "2026-01-31").alquilerId, "a")
  assert.throws(() => assertResidentUnit(context, "other", "2026-01-31"), { status: 403 })
  assert.throws(() => assertResidentUnit(context, "u", "2026-02-01"), { status: 400 })
})

test("El historial de visitas y reservas del inquilino exige su autor y su alquiler actual", () => {
  const { residentRecordWhere } = modules()("lib/resident-access.ts")
  assert.deepEqual(plain(residentRecordWhere({ role: "Inquilino", usuarioId: "actual", units: [{ unidadId: "u", alquilerId: "nuevo" }] })), {
    usuarioId: "actual", OR: [{ unidadId: "u", alquilerId: "nuevo" }],
  })
  const empty = residentRecordWhere({ role: "Inquilino", usuarioId: "anterior", units: [] })
  assert.equal(empty.OR.length, 0)
})

test("Las expensas visibles excluyen meses previos y la fecha de salida exclusiva", () => {
  const { residentExpenseWhere } = modules()("lib/resident-access.ts")
  const where = plain(residentExpenseWhere({ role: "Inquilino", usuarioId: "u", units: [{ unidadId: "dept", ...period("2026-12-15", "2027-02-01") }] }))
  assert.deepEqual(where, { OR: [{ unidadId: "dept", AND: [
    { OR: [{ anio: { gt: 2026 } }, { anio: 2026, mes: { gte: 12 } }] },
    { OR: [{ anio: { lt: 2027 } }, { anio: 2027, mes: { lte: 1 } }] },
  ] }] })
})

test("Una sesión antigua de inquilino pierde permisos cuando no existe alquiler vigente", async () => {
  const load = actor("Inquilino", { usuario: { findUnique: async () => tenantAccount }, alquiler: { findFirst: async () => null } })
  const response = await load("app/api/propietario/mis-visitantes/route.ts").GET()
  assert.equal(response.status, 403)
  assert.match((await response.json()).error, /alquiler vigente/)
})

test("Un inquilino tampoco administra personas ni contratos de alquiler", async () => {
  const load = actor("Inquilino", { usuario: { findUnique: async () => tenantAccount } })
  assert.equal((await load("app/api/inquilinos/route.ts").GET()).status, 403)
  assert.equal((await load("app/api/alquileres/route.ts").POST(request(futureInput))).status, 403)
})

test("El contexto residente usa únicamente los contratos vigentes del inquilino vinculado", async () => {
  let rentalWhere
  const { getResidentContext } = modules()("lib/resident-access.ts")
  const context = await getResidentContext({ usuario: { findUnique: async () => tenantAccount }, inquilino: { findUnique: async () => ({ activo: true }) }, alquiler: { findMany: async ({ where }) => {
    rentalWhere = where
    return [{ id: "new-lease", unidadId: "u", ...period("2026-01-01"), responsableExpensas: "INQUILINO" }]
  } } }, "user", new Date("2026-01-15T12:00:00Z"))
  assert.equal(context.role, "Inquilino")
  assert.equal(context.units[0].alquilerId, "new-lease")
  assert.equal(rentalWhere.inquilinoId, "tenant")
  assert.equal(rentalWhere.fechaInicio.lte.toISOString(), "2026-01-15T00:00:00.000Z")
  assert.equal(rentalWhere.OR[1].fechaFin.gt.toISOString(), "2026-01-15T00:00:00.000Z")
})

test("Las API de visitas y reservas usan el autor y el alquiler vigente, sin historial de ocupantes anteriores", async () => {
  const selectors = []
  const active = { id: "current", unidadId: "u", ...period("2020-01-01"), responsableExpensas: "INQUILINO" }
  const db = {
    usuario: { findUnique: async () => tenantAccount }, inquilino: { findUnique: async () => ({ activo: true }) },
    alquiler: { findFirst: async () => ({ id: "current" }), findMany: async () => [active] },
    reserva: { findMany: async ({ where }) => { selectors.push(plain(where)); return [] } },
    visitante: { findMany: async ({ where }) => { selectors.push(plain(where)); return [] } },
  }
  const load = actor("Inquilino", db)
  assert.equal((await load("app/api/propietario/mis-reservas/route.ts").GET()).status, 200)
  assert.equal((await load("app/api/propietario/mis-visitantes/route.ts").GET()).status, 200)
  for (const where of selectors) assert.deepEqual(where, { usuarioId: "user", OR: [{ unidadId: "u", alquilerId: "current" }] })
})

test("La API del inquilino rechaza visitantes para un departamento ajeno sin escribir", async () => {
  let wrote = false
  const db = {
    usuario: { findUnique: async () => tenantAccount }, inquilino: { findUnique: async () => ({ activo: true }) },
    alquiler: { findFirst: async () => ({ id: "current" }), findMany: async () => [{ id: "current", unidadId: "mine", ...period("2020-01-01"), responsableExpensas: "INQUILINO" }] },
    visitante: { create: async () => { wrote = true } },
  }
  const load = actor("Inquilino", db)
  const today = load("lib/dates.ts").todayInBolivia()
  const response = await load("app/api/propietario/mis-visitantes/route.ts").POST(request({ unidadId: "other", nombres: "Visita", fechaVisita: today }))
  assert.equal(response.status, 403)
  assert.equal(wrote, false)
})

test("La modificación administrativa no reactiva una reserva fuera del alquiler que la solicitó", async () => {
  let wrote = false
  const db = { reserva: { findUnique: async () => ({ id: "r", areaComunId: "a", unidadId: "u", fecha: day("2099-01-01"), horaInicio: "10:00", horaFin: "11:00", estado: "CANCELADA", alquilerId: "old", alquiler: { ...period("2020-01-01", "2020-02-01"), inquilino: { activo: true } } }), update: async () => { wrote = true } } }
  const response = await actor("Admin", db)("app/api/reservas/[id]/route.ts").PATCH(request({ estado: "APROBADA" }, "PATCH"), { params: Promise.resolve({ id: "r" }) })
  assert.equal(response.status, 409)
  assert.equal(wrote, false)
})

test("La alta de un alquiler superpuesto no escribe ni altera al propietario", async () => {
  let written = false, locked = false
  const db = {
    $queryRaw: async () => { locked = true; return [{ id: "u" }] },
    unidad: { findUnique: async () => ({ tipoUnidad: "DEPARTAMENTO" }) },
    inquilino: { findUnique: async () => ({ activo: true }) },
    alquiler: { findMany: async () => [{ id: "previous", ...period("2098-01-01") }], create: async () => { written = true } },
  }
  const response = await actor("Admin", db)("app/api/alquileres/route.ts").POST(request(futureInput))
  assert.equal(response.status, 409)
  assert.equal(locked, true)
  assert.equal(written, false)
})

test("Un alquiler contiguo se registra sin ocupar hoy una unidad programada a futuro", async () => {
  let created, unitUpdated = false
  const db = {
    $queryRaw: async () => [{ id: "u" }],
    unidad: { findUnique: async () => ({ tipoUnidad: "DEPARTAMENTO", estado: "HABITADO_PROPIETARIO" }), update: async () => { unitUpdated = true } },
    inquilino: { findUnique: async () => ({ activo: true }) },
    alquiler: { findMany: async () => [{ id: "previous", ...period("2098-01-01", "2099-01-01") }], findFirst: async () => null, create: async ({ data }) => { created = data; return { id: "new", ...data } } },
    eventoAuditoria: { create: async () => ({}) },
  }
  const response = await actor("Admin", db)("app/api/alquileres/route.ts").POST(request(futureInput))
  assert.equal(response.status, 201)
  assert.equal(created.inquilinoId, "tenant")
  assert.equal(created.fechaInicio.toISOString(), "2099-01-01T00:00:00.000Z")
  assert.equal(unitUpdated, false)
})

test("Registrar una salida cancela autorizaciones futuras y conserva el historial", async () => {
  const calls = []
  const db = {
    $queryRaw: async () => [{ id: "u" }],
    alquiler: { findUnique: async () => ({ id: "a", unidadId: "u", ...period("2020-01-01"), responsableExpensas: "INQUILINO" }), findMany: async () => [], findFirst: async () => null,
      update: async ({ data }) => ({ id: "a", ...data, responsableExpensas: "INQUILINO" }) },
    visitante: { updateMany: async ({ where }) => { calls.push(["visita", where.fechaVisita.gte.toISOString()]); return { count: 1 } } },
    reserva: { updateMany: async ({ where }) => { calls.push(["reserva", where.fecha.gte.toISOString()]); return { count: 1 } } },
    unidad: { findUnique: async () => ({ estado: "ALQUILADO" }), update: async ({ data }) => { calls.push(["estado", data.estado]) } },
    eventoAuditoria: { create: async () => ({}) },
  }
  const response = await actor("Admin", db)("app/api/alquileres/[id]/route.ts").PATCH(request({ fechaFin: "2020-02-01" }, "PATCH"), { params: Promise.resolve({ id: "a" }) })
  assert.equal(response.status, 200)
  assert.deepEqual(calls, [["visita", "2020-02-01T00:00:00.000Z"], ["reserva", "2020-02-01T00:00:00.000Z"], ["estado", "DESOCUPADO"]])
})

test("La consulta de QR rechaza una autorización cuyo alquiler ya finalizó", async () => {
  const secret = process.env.AUTH_SECRET
  process.env.AUTH_SECRET = "tests-lease-qr-long-local-secret"
  try {
    const now = new Date(), today = now.toISOString().slice(0, 10)
    const record = { id: "v", nombres: "Visitante", apellidos: "Prueba", fechaVisita: day(today), estado: "PROGRAMADA", horaDesde: "00:00", horaHasta: "23:59", unidad: { numeroNombre: "101" }, alquilerId: "ended", alquiler: { ...period("2020-01-01", "2020-02-01"), inquilino: { activo: true } } }
    const load = modules({ "@/lib/prisma": { prisma: { visitante: { findUnique: async () => record } } } })
    const token = load("lib/qr.ts").visitToken(record)
    const response = await load("app/api/acceso/validar/route.ts").GET(new Request(`http://localhost/api/acceso/validar?v=v&t=${token}`))
    assert.equal(response.status, 200)
    assert.equal((await response.json()).valid, false)
  } finally { if (secret === undefined) delete process.env.AUTH_SECRET; else process.env.AUTH_SECRET = secret }
})

test("Portería no registra la entrada de un QR emitido por un alquiler terminado", async () => {
  let wrote = false
  const db = { visitante: { findUnique: async () => ({ id: "v", estado: "PROGRAMADA", alquilerId: "ended", alquiler: { ...period("2020-01-01", "2020-02-01"), inquilino: { activo: true } } }), update: async () => { wrote = true } } }
  const response = await actor("Guardia", db)("app/api/visitantes/[id]/route.ts").PATCH(request({ estado: "EN_CURSO" }, "PATCH"), { params: Promise.resolve({ id: "v" }) })
  assert.equal(response.status, 409)
  assert.equal(wrote, false)
})

test("Las notificaciones del inquilino enlazan su portal y verifican alquiler vigente", async () => {
  let criteria, saved
  const db = { usuario: { findMany: async ({ where }) => { criteria = where; return [{ id: "t-user", rol: { nombre: "INQUILINO" } }] } }, notificacion: { upsert: async ({ create }) => { saved = create } } }
  const { notifyUsers } = modules()("lib/notifications.ts")
  await notifyUsers(db, ["t-user"], "key", "Visita", "Tu visita ingresó", "/dashboard/propietario/visitantes", "VISITA")
  assert.equal(saved.enlace, "/dashboard/inquilino/visitantes")
  assert.ok(criteria.OR[1].inquilino.alquileres.some.fechaInicio)
})

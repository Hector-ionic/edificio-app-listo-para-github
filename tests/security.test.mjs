import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { NextRequest } from "next/server.js"
import { encode, getToken } from "next-auth/jwt"
import { modules, actor, request } from "./helpers.mjs"

const apiRoot = path.resolve(import.meta.dirname, "../app/api")
const routes = fs.readdirSync(apiRoot, { recursive: true }).filter(f => f.endsWith("route.ts"))
for (const file of routes) {
  const route = file.replaceAll("\\", "/")
  if (route.startsWith("auth/") || route === "acceso/validar/route.ts") continue
  test(`API ${route}: todos los métodos rechazan solicitudes sin sesión`, async () => {
    const exports = modules()("app/api/" + route)
    for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"]) {
      if (!exports[method]) continue
      const response = await exports[method](request({}, method), { params: Promise.resolve({ id: "record" }) })
      assert.equal(response.status, 401, method)
    }
  })
}

test("Los permisos se consultan en la cuenta actual, no en el rol antiguo de la sesión", async () => {
  const load = modules({
    "@/lib/auth": { auth: async () => ({ user: { id: "user", role: "Admin" } }) },
    "@/lib/prisma": { prisma: { usuario: { findUnique: async () => ({ id: "user", activo: true, rol: { nombre: "GUARDIA" } }) } } },
  })
  assert.equal((await load("lib/api.ts").requireRoles("Admin")).response.status, 403)
})

test("Las cuentas desactivadas pierden acceso a las API con sesiones existentes", async () => {
  const load = actor("Admin", { usuario: { findUnique: async () => ({ activo: false }) } })
  assert.equal((await load("lib/api.ts").requireRoles("Admin")).response.status, 401)
})

test("Guardias no acceden a expensas ni registran pagos", async () => {
  const load = actor("Guardia")
  assert.equal((await load("app/api/finanzas/expensas/route.ts").GET(request({}, "GET"))).status, 403)
  assert.equal((await load("app/api/finanzas/pagos/route.ts").POST(request({}))).status, 403)
})

test("Un propietario tampoco registra pagos: se usa el historial de comprobantes", async () => {
  const load = actor("Propietario", {
    expensa: { findUnique: async () => ({ id: "expense", unidadId: "other", pagos: [] }) },
    propietarioUnidad: { findUnique: async () => null },
  })
  const response = await load("app/api/finanzas/pagos/route.ts").POST(request({ expensaId: "expense", monto: 10, metodoPago: "TRANSFERENCIA", comprobanteRef: "ref" }))
  assert.equal(response.status, 410)
})

test("Un propietario no crea visitas para unidades ajenas", async () => {
  const load = actor("Propietario", {
    usuario: { findUnique: async () => ({ id: "user", activo: true, propietarioId: "owner", rol: { nombre: "PROPIETARIO" } }) },
    propietarioUnidad: { findMany: async () => [{ unidadId: "mine" }] },
  })
  const day = load("lib/dates.ts").todayInBolivia()
  const response = await load("app/api/propietario/mis-visitantes/route.ts").POST(request({ unidadId: "other", nombres: "Visita", fechaVisita: day }))
  assert.equal(response.status, 403)
})

test("El proxy reconoce cookies válidas HTTP y HTTPS y restringe roles", async () => {
  const previous = process.env.AUTH_SECRET
  process.env.AUTH_SECRET = "synthetic-test-secret-not-used-outside-tests"
  try {
    const { proxy } = modules({ "next-auth/jwt": { getToken } })("proxy.ts")
    for (const secure of [false, true]) {
      const cookieName = secure ? "__Secure-authjs.session-token" : "authjs.session-token"
      const cookie = await encode({ secret: process.env.AUTH_SECRET, salt: cookieName, token: { role: "Admin", id: "user" } })
      const req = new NextRequest(`${secure ? "https://example.test" : "http://localhost"}/dashboard/admin`, { headers: { cookie: `${cookieName}=${cookie}` } })
      assert.equal((await proxy(req)).status, 200)
      const restricted = new NextRequest(req.url.replace("admin", "propietario"), { headers: req.headers })
      assert.equal((await proxy(restricted)).status, 307)
    }
    // Login sigue accesible para sustituir una sesión revocada en la BD.
    assert.equal((await proxy(new NextRequest("http://localhost/login"))).status, 200)
  } finally {
    if (previous === undefined) delete process.env.AUTH_SECRET
    else process.env.AUTH_SECRET = previous
  }
})

test("Authorize rechaza una cuenta inactiva y JWT revoca una cuenta cambiada", async () => {
  const user = { id: "user", activo: false, rol: { nombre: "ADMIN" }, updatedAt: new Date("2026-01-01Z") }
  const options = modules({
    "next-auth": () => ({}), "next-auth/providers/credentials": config => config,
    "bcryptjs": { compare: async () => { throw new Error("No debe comprobar una cuenta inactiva") } },
    "@/lib/prisma": { prisma: { usuario: { findFirst: async () => user, findUnique: async () => user } } },
  })("lib/auth.ts").authOptions
  assert.equal(await options.providers[0].authorize({ identificador: "user", password: "password123" }), null)
  assert.equal(await options.callbacks.jwt({ token: { id: "user", sessionVersion: user.updatedAt.toISOString() } }), null)
  user.activo = true
  assert.equal(await options.callbacks.jwt({ token: { id: "user", sessionVersion: "old" } }), null)
})

import test from "node:test"
import assert from "node:assert/strict"
import { actor, modules, request } from "./helpers.mjs"

test("El dashboard calcula ocupación de departamentos desde alquileres vigentes y conserva el mismo estado en las últimas unidades", async () => {
  let criteria
  const base = { bloque: "BLOQUE_A", piso: "PISO_1", tipoUnidad: "DEPARTAMENTO" }
  const units = [
    { ...base, id: "rent-current", numeroNombre: "101", estado: "DESOCUPADO", createdAt: new Date("2026-01-04Z"), alquileres: [{ id: "active" }], _count: { alquileres: 1 } },
    { ...base, id: "rent-ended", numeroNombre: "102", estado: "ALQUILADO", createdAt: new Date("2026-01-03Z"), alquileres: [], _count: { alquileres: 1 } },
    { ...base, id: "rent-future", numeroNombre: "103", estado: "DESOCUPADO", createdAt: new Date("2026-01-02Z"), alquileres: [], _count: { alquileres: 1 } },
    { ...base, id: "owner", numeroNombre: "104", estado: "HABITADO_PROPIETARIO", createdAt: new Date("2026-01-01Z"), alquileres: [], _count: { alquileres: 0 } },
  ]
  const db = {
    unidad: { findMany: async options => { criteria = options; return units } },
    propietario: { count: async () => 4, findMany: async () => [] },
    reserva: { count: async () => 0 }, visitante: { count: async () => 0, findMany: async () => [] }, comunicado: { count: async () => 0 },
  }
  const response = await actor("Admin", db)("app/api/dashboard/route.ts").GET()
  assert.equal(response.status, 200)
  const data = await response.json()
  assert.equal(criteria.where.tipoUnidad.not, "AREA_COMUN")
  assert.ok(criteria.select.alquileres.where.fechaInicio.lte instanceof Date)
  assert.equal(data.resumen.totalUnidades, 4)
  assert.equal(data.resumen.alquiladas, 1)
  assert.equal(data.resumen.habitadas, 1)
  assert.equal(data.resumen.desocupadas, 2)
  assert.equal(data.resumen.porcentajeOcupacion, 50)
  assert.equal(data.ultimasUnidades[0].estado, "ALQUILADO")
  assert.equal(data.ultimasUnidades.find(u => u.id === "rent-ended").estado, "DESOCUPADO")
  assert.equal(data.ultimasUnidades.find(u => u.id === "rent-future").estado, "DESOCUPADO")
})

test("Admin y guardia redirigen al inquilino hacia su propio portal", async () => {
  const load = modules({
    "@/lib/auth": { auth: async () => ({ user: { id: "u", role: "Inquilino" } }) },
    "next/navigation": { redirect: destination => { throw new Error(destination) } },
    "@/components/layout/Sidebar": {}, "@/components/layout/SidebarGuardia": {}, "@/components/layout/DashboardShell": {},
  })
  for (const path of ["app/dashboard/admin/layout.tsx", "app/dashboard/guardia/layout.tsx"]) {
    await assert.rejects(load(path).default({ children: null }), /\/dashboard\/inquilino/)
  }
})

const input = { nombres: "Inquilino", apellidos: "Prueba", email: "inquilino@example.test", password: "password-temporal-seguro", rolId: "tenant-role", activo: true }
test("La API de usuarios no crea cuentas de inquilinos sin su perfil", async () => {
  let written = false
  const db = { rol: { findUnique: async () => ({ nombre: "INQUILINO" }) }, usuario: { create: async () => { written = true } } }
  const response = await actor("Admin", db)("app/api/usuarios/route.ts").POST(request(input))
  assert.equal(response.status, 400)
  assert.equal(written, false)
})

test("La API crea una cuenta vinculada a un inquilino existente sin duplicar su identidad", async () => {
  let stored
  const db = {
    rol: { findUnique: async () => ({ nombre: "INQUILINO" }) },
    inquilino: { findUnique: async ({ where }) => ({ id: where.id, activo: true, usuario: null }) },
    usuario: { create: async ({ data }) => { stored = data; return { id: "account", inquilinoId: data.inquilinoId, rolId: data.rolId } } },
  }
  const response = await actor("Admin", db)("app/api/usuarios/route.ts").POST(request({ ...input, inquilinoId: "tenant" }))
  assert.equal(response.status, 201)
  assert.equal(stored.inquilinoId, "tenant")
  assert.notEqual(stored.password, input.password)
  assert.equal((await response.json()).password, undefined)
})

test("Un perfil de inquilino que ya tiene cuenta rechaza una cuenta duplicada", async () => {
  let written = false
  const db = {
    rol: { findUnique: async () => ({ nombre: "INQUILINO" }) },
    inquilino: { findUnique: async () => ({ id: "tenant", activo: true, usuario: { id: "existing" } }) },
    usuario: { create: async () => { written = true } },
  }
  const response = await actor("Admin", db)("app/api/usuarios/route.ts").POST(request({ ...input, inquilinoId: "tenant" }))
  assert.equal(response.status, 409)
  assert.equal(written, false)
})

test("Cambiar un rol a Inquilino tampoco deja una cuenta sin perfil vinculado", async () => {
  let written = false
  const db = {
    rol: { findUnique: async () => ({ nombre: "INQUILINO" }) },
    usuario: { findUnique: async ({ where }) => ({ id: where.id, activo: true, propietarioId: null, inquilinoId: null, rol: { nombre: "ADMIN" } }), update: async () => { written = true } },
  }
  const response = await actor("Admin", db)("app/api/usuarios/[id]/route.ts").PUT(request({ rolId: "tenant-role" }, "PUT"), { params: Promise.resolve({ id: "other" }) })
  assert.equal(response.status, 400)
  assert.equal(written, false)
})

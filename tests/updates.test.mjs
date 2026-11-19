import test from "node:test"
import assert from "node:assert/strict"
import { actor, request } from "./helpers.mjs"

test("Editar el nombre de una cuenta no reactiva la cuenta ni cambia sus vínculos", async () => {
  let updated
  const route = actor("Admin", { usuario: {
    findUnique: async ({ where }) => ({ id: where.id, activo: where.id === "user", propietarioId: null, inquilinoId: null, rol: { nombre: "ADMIN" } }),
    update: async ({ data }) => { updated = data; return { id: "other", ...data } },
  } })("app/api/usuarios/[id]/route.ts")
  const response = await route.PUT(request({ nombres: "Nombre corregido" }, "PUT"), { params: Promise.resolve({ id: "other" }) })
  assert.equal(response.status, 200)
  assert.deepEqual(Object.keys(updated), ["nombres"])
})

test("Editar el motivo de una reserva aprobada conserva su estado", async () => {
  let updated
  const route = actor("Admin", {
    reserva: {
      findUnique: async () => ({ id: "r", areaComunId: "a", unidadId: "u", fecha: new Date("2099-01-01Z"), horaInicio: "10:00", horaFin: "12:00", estado: "APROBADA" }),
      findMany: async () => [],
      update: async ({ data }) => { updated = data; return { id: "r", ...data } },
    },
    areaComun: { findUnique: async () => ({ activa: true, horaInicio: "08:00", horaFin: "22:00" }) },
  })("app/api/reservas/[id]/route.ts")
  assert.equal((await route.PATCH(request({ motivo: "Reunión" }, "PATCH"), { params: Promise.resolve({ id: "r" }) })).status, 200)
  assert.equal(updated.estado, "APROBADA")
  assert.equal(updated.motivo, "Reunión")
})

test("Comunicados para propietarios excluyen inactivos y vencidos también en la API", async () => {
  const load = actor("Propietario", { comunicado: { findMany: async ({ where }) => {
    assert.equal(where.activo, true)
    assert.equal(where.OR[0].fechaExpiracion, null)
    assert.ok(where.OR[1].fechaExpiracion.gte instanceof Date)
    return []
  } } })
  assert.equal((await load("app/api/comunicados/route.ts").GET()).status, 200)
})

test("El calendario compartido no consulta los motivos privados de las reservas", async () => {
  const load = actor("Propietario", { reserva: { findMany: async ({ select }) => {
    assert.ok(select)
    assert.equal(select.motivo, undefined)
    assert.equal(select.fecha, true)
    assert.equal(select.horaInicio, true)
    return []
  } } })
  assert.equal((await load("app/api/propietario/calendario-reservas/route.ts").GET()).status, 200)
})

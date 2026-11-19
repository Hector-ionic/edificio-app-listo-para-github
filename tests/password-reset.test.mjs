import test from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import nodemailer from "nodemailer"
import { modules, request } from "./helpers.mjs"

const token = "a".repeat(64)
const password = "NuevaClave123"
const digest = createHash("sha256").update(token).digest("hex")
const record = { id: "reset", email: "Owner@example.test", token: digest, expiresAt: new Date("2099-01-01Z") }

test("Recuperación: valida email, token y contraseña antes de consultar la base", async () => {
  const load = modules()
  const forgot = load("app/api/auth/forgot-password/route.ts")
  const reset = load("app/api/auth/reset-password/route.ts")
  assert.equal((await forgot.POST(request({ email: { unexpected: true } }))).status, 400)
  for (const body of [{ token, password: "123" }, { token: "falso", password }, { token, password: "á".repeat(40) }]) {
    assert.equal((await reset.POST(request(body))).status, 400)
  }
})

test("Recuperación: un token vencido no permite cambiar la contraseña", async () => {
  const load = modules({ "@/lib/prisma": { prisma: {
    passwordResetToken: { findUnique: async () => ({ ...record, expiresAt: new Date("2020-01-01Z") }) },
  } } })
  assert.equal((await load("app/api/auth/reset-password/route.ts").POST(request({ token, password }))).status, 400)
})

test("Recuperación: un enlace consumido entre la lectura y la transacción se rechaza", async () => {
  const load = modules({ "@/lib/prisma": { prisma: {
    passwordResetToken: { findUnique: async () => record },
    $transaction: async fn => fn({ passwordResetToken: { findUnique: async () => null } }),
  } } })
  assert.equal((await load("app/api/auth/reset-password/route.ts").POST(request({ token, password }))).status, 400)
})

test("Recuperación: cambiar la contraseña consume todos los enlaces y evita reutilizarlos", async () => {
  let available = true
  let hash
  const db = {
    passwordResetToken: {
      findUnique: async ({ where }) => { assert.equal(where.token, digest); return available ? record : null },
      deleteMany: async ({ where }) => { assert.equal(where.email, record.email); available = false },
    },
    usuario: {
      findUnique: async () => ({ id: "user", activo: true }),
      update: async ({ data }) => { hash = data.password },
    },
    $transaction: async fn => fn(db),
  }
  const route = modules({ "@/lib/prisma": { prisma: db } })("app/api/auth/reset-password/route.ts")
  assert.equal((await route.POST(request({ token, password }))).status, 200)
  assert.match(hash, /^\$2[aby]\$/)
  assert.notEqual(hash, password)
  assert.equal((await route.POST(request({ token, password }))).status, 400)
})

test("Recuperación: almacena el resumen, usa el email real y responde igual para cuentas desconocidas", async () => {
  let stored
  let mailed
  let user = { email: record.email }
  const load = modules({
    "@/lib/prisma": { prisma: {
      usuario: { findFirst: async ({ where }) => {
        assert.equal(where.email.mode, "insensitive")
        assert.equal(where.activo, true)
        return user
      } },
      passwordResetToken: { create: async ({ data }) => { stored = data; return { id: "reset" } } },
    } },
    "@/lib/mail": { sendPasswordResetEmail: async (email, value) => { mailed = value; assert.equal(email, record.email); return { success: true } } },
  })
  const route = load("app/api/auth/forgot-password/route.ts")
  const existing = await route.POST(request({ email: "owner@example.test" }))
  assert.equal(existing.status, 200)
  assert.notEqual(stored.token, mailed)
  assert.equal(stored.token, createHash("sha256").update(mailed).digest("hex"))
  user = null
  const missing = await route.POST(request({ email: "missing@example.test" }))
  assert.deepEqual(await missing.json(), await existing.json())
})

test("Recuperación: elimina el enlace si falla el envío del correo", async () => {
  let deleted = false
  const load = modules({
    "@/lib/prisma": { prisma: {
      usuario: { findFirst: async () => ({ email: record.email }) },
      passwordResetToken: {
        create: async () => ({ id: "failed" }),
        deleteMany: async ({ where }) => { assert.equal(where.id, "failed"); deleted = true },
      },
    } },
    "@/lib/mail": { sendPasswordResetEmail: async () => ({ success: false }) },
  })
  assert.equal((await load("app/api/auth/forgot-password/route.ts").POST(request({ email: record.email }))).status, 200)
  assert.equal(deleted, true)
})

test("El correo de recuperación es compatible con Nodemailer actualizado sin realizar envíos", async () => {
  let message
  const previous = process.env.NEXT_PUBLIC_APP_URL
  process.env.NEXT_PUBLIC_APP_URL = "https://example.test"
  try {
    const transport = nodemailer.createTransport({ jsonTransport: true })
    const load = modules({ nodemailer: { createTransport: () => ({ sendMail: async options => {
      const result = await transport.sendMail(options)
      message = JSON.parse(result.message)
      return result
    } }) } })
    const result = await load("lib/mail.ts").sendPasswordResetEmail(record.email, token)
    assert.equal(result.success, true)
    assert.equal(message.to[0].address, record.email)
    assert.ok(message.html.includes(`https://example.test/reset-password?token=${token}`))
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_APP_URL
    else process.env.NEXT_PUBLIC_APP_URL = previous
  }
})

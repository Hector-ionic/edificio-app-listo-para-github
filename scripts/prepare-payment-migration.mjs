import { config } from "dotenv"
import pg from "pg"
import fs from "node:fs/promises"
import path from "node:path"
import { randomBytes, createCipheriv, createHash } from "node:crypto"
import { gzipSync } from "node:zlib"
config({ path: [".env.local", ".env"], quiet: true })
const db = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000 })
const directory = path.resolve(".cache/external-payment-migration")
const quote = value => '"' + value.replaceAll('"', '""') + '"'
const digest = rows => createHash("sha256").update(JSON.stringify(rows.map(row => JSON.stringify(row)).sort())).digest("hex")
try {
  await db.connect()
  const { rows: tables } = await db.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name <> '_prisma_migrations' ORDER BY table_name")
  const snapshot = []
  for (const { table_name: name } of tables) {
    const { rows } = await db.query(`SELECT * FROM ${quote(name)}`)
    snapshot.push({ name, columns: rows[0] ? Object.keys(rows[0]) : [], rows, hash: digest(rows) })
  }
  await fs.mkdir(directory, { recursive: true })
  const key = randomBytes(32), iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", key, iv)
  const encrypted = Buffer.concat([cipher.update(gzipSync(Buffer.from(JSON.stringify(snapshot)))), cipher.final()])
  const stamp = new Date().toISOString().replaceAll(/[:.]/g, "-")
  await fs.writeFile(path.join(directory, `${stamp}.key`), key, { flag: "wx" })
  await fs.writeFile(path.join(directory, `${stamp}.backup`), Buffer.concat([iv, cipher.getAuthTag(), encrypted]), { flag: "wx" })
  await fs.writeFile(path.join(directory, "baseline.json"), JSON.stringify(snapshot.map(({ rows, ...table }) => ({ ...table, count: rows.length })), null, 2))
  console.log(`Respaldo cifrado guardado. Tablas: ${snapshot.length}. Registros: ${snapshot.reduce((sum, table) => sum + table.rows.length, 0)}.`)
} catch (error) {
  console.error(`No se preparó la migración: ${error.code || error.name}. No se modificaron datos.`)
  process.exitCode = 1
} finally { await db.end() }

import { config } from "dotenv"
import pg from "pg"
import fs from "node:fs/promises"
import { randomUUID, createHash, randomBytes, createCipheriv } from "node:crypto"
import { gzipSync } from "node:zlib"
config({ path: [".env.local", ".env"], quiet: true })
const db = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000 })
const name = "20261016000100_pagos_externos"
const quote = value => '"' + value.replaceAll('"', '""') + '"'
const digest = rows => createHash("sha256").update(JSON.stringify(rows.map(row => JSON.stringify(row)).sort())).digest("hex")
try {

  const sql = await fs.readFile(`prisma/migrations/${name}/migration.sql`, "utf8")
  await db.connect(); await db.query("BEGIN"); await db.query("SELECT pg_advisory_xact_lock(72707349)")
  const applied = await db.query('SELECT migration_name FROM "_prisma_migrations" WHERE migration_name=$1 AND finished_at IS NOT NULL', [name])
  if (applied.rowCount) throw new Error("ALREADY_APPLIED")
  const unfinished = await db.query('SELECT id FROM "_prisma_migrations" WHERE finished_at IS NULL AND rolled_back_at IS NULL')
  if (unfinished.rowCount) throw new Error("UNFINISHED_MIGRATION")
  // Bloquea escrituras durante el respaldo y la migración aditiva; no se detienen otros procesos.
  await db.query("SET LOCAL lock_timeout = '10s'")
  const { rows: tables } = await db.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name <> '_prisma_migrations' ORDER BY table_name")
  await db.query("LOCK TABLE " + tables.map(t => quote(t.table_name)).join(",") + " IN SHARE ROW EXCLUSIVE MODE")
  const snapshot = []
  for(const t of tables) {
    const {rows} = await db.query(`SELECT * FROM ${quote(t.table_name)}`)
    snapshot.push({name:t.table_name, columns:rows[0]?Object.keys(rows[0]):[], rows, count:rows.length, hash:digest(rows)})
  }
  const directory = ".cache/external-payment-migration"
  await fs.mkdir(directory,{recursive:true})
  const key=randomBytes(32),iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",key,iv)
  const encrypted=Buffer.concat([cipher.update(gzipSync(Buffer.from(JSON.stringify(snapshot)))),cipher.final()])
  const stamp=new Date().toISOString().replaceAll(/[:.]/g,"-")
  await fs.writeFile(`${directory}/${stamp}.key`,key,{flag:"wx"})
  await fs.writeFile(`${directory}/${stamp}.backup`,Buffer.concat([iv,cipher.getAuthTag(),encrypted]),{flag:"wx"})
  const baseline=snapshot
  async function verify() {
    for (const table of baseline) {
      const columns = table.columns.length ? table.columns.map(quote).join(",") : "*"
      const { rows } = await db.query(`SELECT ${columns} FROM ${quote(table.name)}`)
      if (rows.length !== table.count || digest(rows) !== table.hash) throw new Error("BASELINE_CHANGED:" + table.name)
    }
  }
  await verify()
  await db.query(sql.replace(/^BEGIN;\s*/, "").replace(/COMMIT;\s*$/, ""))
  await verify()
  await db.query('INSERT INTO "_prisma_migrations" (id,checksum,migration_name,started_at,finished_at,applied_steps_count) VALUES ($1,$2,$3,NOW(),NOW(),1)', [randomUUID(), createHash("sha256").update(sql).digest("hex"), name])
  await db.query("COMMIT")
  console.log(`Migración aplicada y registrada. Registro de pagos externos disponible. Todos los datos anteriores conservaron su hash.`)
} catch (error) {
  try { await db.query("ROLLBACK") } catch {}
  console.error(`Migración detenida: ${error.code || error.message || error.name}.`)
  process.exitCode = 1
} finally { await db.end() }


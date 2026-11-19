import { config } from "dotenv"
import pg from "pg"
import fs from "node:fs/promises"
import { randomUUID, createHash } from "node:crypto"
config({ path: [".env.local", ".env"], quiet: true })
const db = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000 })
const name = "20261014000100_historial_propiedad"
const quote = value => '"' + value.replaceAll('"', '""') + '"'
const digest = rows => createHash("sha256").update(JSON.stringify(rows.map(row => JSON.stringify(row)).sort())).digest("hex")
try {
  const baseline = JSON.parse(await fs.readFile(".cache/ownership-migration/baseline.json", "utf8"))
  const sql = await fs.readFile(`prisma/migrations/${name}/migration.sql`, "utf8")
  await db.connect(); await db.query("BEGIN"); await db.query("SELECT pg_advisory_xact_lock(72707349)")
  const applied = await db.query('SELECT migration_name FROM "_prisma_migrations" WHERE migration_name=$1 AND finished_at IS NOT NULL', [name])
  if (applied.rowCount) throw new Error("ALREADY_APPLIED")
  const unfinished = await db.query('SELECT id FROM "_prisma_migrations" WHERE finished_at IS NULL AND rolled_back_at IS NULL')
  if (unfinished.rowCount) throw new Error("UNFINISHED_MIGRATION")
  async function verify() {
    for (const table of baseline) {
      const columns = table.columns.length ? table.columns.map(quote).join(",") : "*"
      const { rows } = await db.query(`SELECT ${columns} FROM ${quote(table.name)}`)
      if (rows.length !== table.count || digest(rows) !== table.hash) throw new Error("BASELINE_CHANGED")
    }
  }
  await verify()
  await db.query(sql.replace(/^BEGIN;\s*/, "").replace(/COMMIT;\s*$/, ""))
  await verify()
  const count = await db.query('SELECT (SELECT count(*) FROM historial_propiedad)::int AS history, (SELECT count(*) FROM propietarios_unidades)::int AS links')
  if (count.rows[0].history !== count.rows[0].links) throw new Error("HISTORY_COUNT_MISMATCH")
  await db.query('INSERT INTO "_prisma_migrations" (id,checksum,migration_name,started_at,finished_at,applied_steps_count) VALUES ($1,$2,$3,NOW(),NOW(),1)', [randomUUID(), createHash("sha256").update(sql).digest("hex"), name])
  await db.query("COMMIT")
  console.log(`Migración aplicada y registrada. Historiales iniciales: ${count.rows[0].history}. Todos los datos anteriores conservaron su hash.`)
} catch (error) {
  try { await db.query("ROLLBACK") } catch {}
  console.error(`Migración detenida: ${error.code || error.message || error.name}.`)
  process.exitCode = 1
} finally { await db.end() }

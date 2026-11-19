import fs from "node:fs";
import { createDecipheriv } from "node:crypto";
import { gunzipSync } from "node:zlib";
import nextEnv from "@next/env";
const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production", {
  info() {},
  error() {},
});
const file = process.argv[2],
  restore = process.argv.includes("--restore");
if (!file)
  throw new Error(
    "Uso: node scripts/restore-backup.mjs archivo.edabackup [--restore]",
  );
const key = process.env.BACKUP_ENCRYPTION_KEY;
if (!key || !/^[a-f0-9]{64}$/i.test(key))
  throw new Error("Configura la clave de cifrado original");
const data = fs.readFileSync(file);
if (data.subarray(0, 4).toString() !== "EDA1")
  throw new Error("Formato inválido");
const decipher = createDecipheriv(
  "aes-256-gcm",
  Buffer.from(key, "hex"),
  data.subarray(4, 16),
);
decipher.setAuthTag(data.subarray(16, 32));
const payload = JSON.parse(
  gunzipSync(
    Buffer.concat([decipher.update(data.subarray(32)), decipher.final()]),
    { maxOutputLength: 256 * 1024 * 1024 },
  ),
);
if (payload.version !== 1 || !Array.isArray(payload.tables))
  throw new Error("Contenido inválido");
let db;
if (restore) {
  const target = process.env.RESTORE_DATABASE_URL;
  if (!target || target === process.env.DATABASE_URL)
    throw new Error(
      "RESTORE_DATABASE_URL debe ser una base diferente a la aplicación",
    );
  const pg = await import("pg");
  db = new pg.default.Client({ connectionString: target });
  await db.connect();
  if (
    (
      await db.query(
        "SELECT table_name FROM information_schema.tables WHERE table_schema='public'",
      )
    ).rows.length
  ) {
    await db.end();
    throw new Error("La base de destino debe estar vacía");
  }
} else {
  const { PGlite } = await import("@electric-sql/pglite");
  db = new PGlite();
}
const exec = (sql) => (db.exec ? db.exec(sql) : db.query(sql));
try {
  await exec("BEGIN");
  await exec(payload.schema);
  let count = 0;
  for (const table of payload.tables) {
    if (!/^\w+$/.test(table.name)) throw new Error("Tabla inválida");
    for (const row of table.rows) {
      const columns = Object.keys(row);
      if (columns.some((c) => !/^\w+$/.test(c)))
        throw new Error("Columna inválida");
      const values = columns.map((c) =>
        table.jsonColumns.includes(c) && row[c] !== null
          ? JSON.stringify(row[c])
          : row[c],
      );
      await db.query(
        'INSERT INTO "' +
          table.name +
          '" (' +
          columns.map((c) => '"' + c + '"').join(",") +
          ") VALUES (" +
          columns.map((_, i) => "$" + (i + 1)).join(",") +
          ")",
        values,
      );
      count++;
    }
  }
  await exec("COMMIT");
  console.log(
    JSON.stringify({
      mode: restore ? "restored" : "verified-in-isolated-postgres",
      tables: payload.tables.length,
      rows: count,
    }),
  );
  if (restore)
    console.log(
      "Registra el historial de migraciones como aplicado después de verificar el esquema; conserva la clave y los archivos de respaldo.",
    );
} catch (error) {
  await exec("ROLLBACK").catch(() => {});
  throw error;
} finally {
  if (db.close) await db.close();
  else await db.end();
}

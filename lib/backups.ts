import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  createHash,
} from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import fs from "node:fs/promises";
import path from "node:path";
import { writeBackupFile, readBackupFile } from "@/lib/backup-storage";

type BackupContent = {
  version: number;
  createdAt: string;
  schema: string;
  tables: {
    name: string;
    jsonColumns: string[];
    rows: Record<string, unknown>[];
  }[];
};
function encryptionKey() {
  const text = process.env.BACKUP_ENCRYPTION_KEY;
  if (!text || !/^[a-f0-9]{64}$/i.test(text))
    throw new Error(
      "Configura BACKUP_ENCRYPTION_KEY con 64 caracteres hexadecimales",
    );
  return Buffer.from(text, "hex");
}
export function encryptBackup(content: BackupContent) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(gzipSync(Buffer.from(JSON.stringify(content)))),
    cipher.final(),
  ]);
  return Buffer.concat([
    Buffer.from("EDA1"),
    iv,
    cipher.getAuthTag(),
    encrypted,
  ]);
}
export function decryptBackup(data: Buffer): BackupContent {
  if (data.subarray(0, 4).toString() !== "EDA1")
    throw new Error("Formato de respaldo inválido");
  const cipher = createDecipheriv(
    "aes-256-gcm",
    encryptionKey(),
    data.subarray(4, 16),
  );
  cipher.setAuthTag(data.subarray(16, 32));
  return JSON.parse(
    gunzipSync(
      Buffer.concat([cipher.update(data.subarray(32)), cipher.final()]),
      { maxOutputLength: 256 * 1024 * 1024 },
    ).toString(),
  );
}
// Padres antes que hijos: permite restaurar relaciones de alquiler y comprobantes.
export function orderedBackupModels(models = Prisma.dmmf.datamodel.models) {
  const pending = [...models];
  const ordered: typeof pending = [];
  const seen = new Set<string>();
  while (pending.length) {
    const i = pending.findIndex((model) =>
      model.fields.every(
        (field) => !field.relationFromFields?.length || seen.has(field.type),
      ),
    );
    if (i < 0)
      throw new Error("No se pudo ordenar las relaciones del respaldo");
    const [model] = pending.splice(i, 1);
    ordered.push(model);
    seen.add(model.name);
  }
  return ordered;
}
export async function createDatabaseBackup(key: string) {
  const existing = await prisma.respaldo.findUnique({ where: { clave: key } });
  if (existing) return { id: existing.id, verificado: existing.verificado };
  const migrationRoot = path.join(process.cwd(), "prisma", "migrations");
  const directories = (await fs.readdir(migrationRoot, { withFileTypes: true }))
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
  const schema = (
    await Promise.all(
      directories.map((d) =>
        fs.readFile(path.join(migrationRoot, d, "migration.sql"), "utf8"),
      ),
    )
  ).join("\n");
  const tables = await prisma.$transaction(
    async (tx) => {
      const result: BackupContent["tables"] = [];
      for (const model of orderedBackupModels()) {
        const tableName = model.dbName ?? model.name;
        if (!/^\w+$/.test(tableName))
          throw new Error("Nombre de tabla no permitido");
        const rows = await tx.$queryRawUnsafe<Record<string, unknown>[]>(
          'SELECT * FROM "' + tableName + '"',
        );
        result.push({
          name: tableName,
          jsonColumns: model.fields
            .filter((f) => f.type === "Json")
            .map((f) => f.dbName ?? f.name),
          rows,
        });
      }
      return result;
    },
    { isolationLevel: "RepeatableRead", timeout: 60000 },
  );
  const payload: BackupContent = {
    version: 1,
    createdAt: new Date().toISOString(),
    schema,
    tables,
  };
  const encrypted = encryptBackup(payload);
  const decoded = decryptBackup(encrypted);
  if (JSON.stringify(decoded) !== JSON.stringify(payload))
    throw new Error("La verificación de integridad falló");
  const name = Date.now() + "-" + randomBytes(8).toString("hex") + ".edabackup";
  const location = await writeBackupFile(name, encrypted);
  const record = await prisma.respaldo.create({
    data: {
      clave: key,
      archivo: location,
      sha256: createHash("sha256").update(encrypted).digest("hex"),
      bytes: encrypted.length,
      tablas: tables.length,
      verificado: true,
    },
  });
  return { id: record.id, verificado: true, bytes: record.bytes };
}
export async function backupFile(id: string) {
  const record = await prisma.respaldo.findUnique({ where: { id } });
  if (!record) throw new Error("Respaldo no encontrado");
  const { name, data } = await readBackupFile(record.archivo);
  if (createHash("sha256").update(data).digest("hex") !== record.sha256)
    throw new Error("El archivo de respaldo cambió");
  return { record, name, data };
}

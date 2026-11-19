import { put, get } from "@vercel/blob";
import fs from "node:fs/promises";
import path from "node:path";

const filenamePattern = /^[\w.-]+\.edabackup$/;

function storageProvider() {
  const provider =
    process.env.BACKUP_STORAGE || (process.env.VERCEL ? "blob" : "local");
  if (provider !== "blob" && provider !== "local")
    throw new Error("BACKUP_STORAGE debe ser local o blob");
  if (process.env.VERCEL && provider === "local")
    throw new Error(
      "Vercel requiere almacenamiento persistente para los respaldos",
    );
  return provider;
}

export async function writeBackupFile(name: string, data: Buffer) {
  if (!filenamePattern.test(name))
    throw new Error("Nombre de respaldo inválido");
  if (storageProvider() === "blob") {
    const pathname = "backups/" + name;
    await put(pathname, data, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: false,
      contentType: "application/octet-stream",
    });
    // Guardar el proveedor en cada registro mantiene accesibles las copias
    // locales antiguas cuando se cambia el almacenamiento de las nuevas.
    return "blob:" + pathname;
  }
  const root = path.resolve(process.env.APP_DATA_DIR || ".data", "backups");
  await fs.mkdir(root, { recursive: true });
  await fs.writeFile(path.join(root, name), data, { flag: "wx", mode: 0o600 });
  return name;
}

export async function readBackupFile(location: string) {
  if (location.startsWith("blob:backups/")) {
    const name = location.slice("blob:backups/".length);
    if (!filenamePattern.test(name)) throw new Error("Ruta inválida");
    const result = await get("backups/" + name, {
      access: "private",
      useCache: false,
    });
    if (!result || result.statusCode !== 200 || !result.stream)
      throw new Error("Respaldo no encontrado en el almacenamiento privado");
    const data = Buffer.from(await new Response(result.stream).arrayBuffer());
    return { name, data };
  }
  if (!filenamePattern.test(location)) throw new Error("Ruta inválida");
  const data = await fs.readFile(
    path.resolve(process.env.APP_DATA_DIR || ".data", "backups", location),
  );
  return { name: location, data };
}

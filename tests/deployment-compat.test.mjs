import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import ts from "typescript";
import { modules, request } from "./helpers.mjs";

function withSecrets(action) {
  const keys = ["CRON_SECRET", "AUTOMATION_TOKEN"];
  const previous = keys.map((key) => process.env[key]);
  process.env.CRON_SECRET = "synthetic-independent-cron-secret";
  process.env.AUTOMATION_TOKEN = "synthetic-independent-worker-secret";
  return Promise.resolve()
    .then(action)
    .finally(() => {
      keys.forEach((key, index) => {
        if (previous[index] === undefined) delete process.env[key];
        else process.env[key] = previous[index];
      });
    });
}

test("El cron diario sólo acepta Bearer CRON_SECRET y rechaza cabeceras alteradas o ausentes", () =>
  withSecrets(() => {
    const { validCronToken } = modules()("lib/internal-auth.ts");
    assert.equal(
      validCronToken("Bearer synthetic-independent-cron-secret"),
      true,
    );
    for (const header of [
      null,
      "",
      "synthetic-independent-cron-secret",
      "Bearer synthetic-independent-worker-secret",
      "Bearer inválido-ñ",
      "Bearer synthetic-independent-cron-secreu",
    ]) {
      assert.equal(validCronToken(header), false);
    }
    delete process.env.CRON_SECRET;
    assert.equal(
      validCronToken("Bearer synthetic-independent-worker-secret"),
      false,
    );
  }));

test("GET ejecuta el ciclo autorizado y POST mantiene separado el token del trabajador", () =>
  withSecrets(async () => {
    let cycles = 0;
    const route = modules({
      "@/lib/automation": {
        runAutomationCycle: async () => {
          cycles++;
          return { activa: true, procesadas: 1 };
        },
      },
    })("app/api/interno/automatizaciones/route.ts");
    const get = (token) =>
      new Request("https://example.test/api/interno/automatizaciones", {
        headers: { Authorization: "Bearer " + token },
      });
    const post = (token) =>
      new Request("https://example.test/api/interno/automatizaciones", {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
      });
    assert.equal((await route.GET(request({}, "GET"))).status, 401);
    assert.equal(
      (await route.GET(get("synthetic-independent-worker-secret"))).status,
      401,
    );
    assert.equal(
      (await route.POST(post("synthetic-independent-cron-secret"))).status,
      401,
    );
    assert.equal(cycles, 0);
    const cron = await route.GET(get("synthetic-independent-cron-secret"));
    assert.equal(cron.status, 200);
    assert.equal((await cron.json()).procesadas, 1);
    assert.equal(
      (await route.POST(post("synthetic-independent-worker-secret"))).status,
      200,
    );
    assert.equal(cycles, 2);
    assert.equal(route.maxDuration, 120);
    assert.equal(route.runtime, "nodejs");
  }));

function withEnvironment(values, action) {
  const previous = Object.fromEntries(
    Object.keys(values).map((key) => [key, process.env[key]]),
  );
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  return Promise.resolve()
    .then(action)
    .finally(() => {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    });
}

const unavailableFilesystem = {
  mkdir: async () => {
    throw new Error("No debe usar el disco local en Vercel");
  },
  writeFile: async () => {
    throw new Error("No debe usar el disco local en Vercel");
  },
  readFile: async () => {
    throw new Error("No debe usar el disco local para un Blob");
  },
};

test("En Vercel el respaldo se escribe y lee en Blob privado, sin sobrescritura ni caché", () =>
  withEnvironment({ VERCEL: "1", BACKUP_STORAGE: undefined }, async () => {
    const payload = Buffer.from("encrypted-backup-fixture");
    const calls = [];
    const storage = modules({
      "node:fs/promises": unavailableFilesystem,
      "@vercel/blob": {
        put: async (pathname, data, options) => {
          calls.push({ operation: "put", pathname, data, options });
        },
        get: async (pathname, options) => {
          calls.push({ operation: "get", pathname, options });
          return { statusCode: 200, stream: new Response(payload).body };
        },
      },
    })("lib/backup-storage.ts");
    const location = await storage.writeBackupFile(
      "fixture.edabackup",
      payload,
    );
    assert.equal(location, "blob:backups/fixture.edabackup");
    const recovered = await storage.readBackupFile(location);
    assert.equal(recovered.name, "fixture.edabackup");
    assert.deepEqual(recovered.data, payload);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].options.access, "private");
    assert.equal(calls[0].options.allowOverwrite, false);
    assert.equal(calls[0].options.addRandomSuffix, false);
    assert.equal(calls[0].options.contentType, "application/octet-stream");
    assert.equal(calls[1].options.access, "private");
    assert.equal(calls[1].options.useCache, false);
    assert.equal(calls[1].pathname, calls[0].pathname);
  }));

test("Vercel rechaza almacenamiento local y público antes de escribir datos", () =>
  withEnvironment({ VERCEL: "1", BACKUP_STORAGE: "local" }, async () => {
    let writes = 0;
    const storage = modules({
      "node:fs/promises": unavailableFilesystem,
      "@vercel/blob": {
        put: async () => {
          writes++;
        },
        get: async () => {
          throw new Error("No debe leer Blob");
        },
      },
    })("lib/backup-storage.ts");
    await assert.rejects(
      storage.writeBackupFile("fixture.edabackup", Buffer.from("data")),
      /persistente/,
    );
    process.env.BACKUP_STORAGE = "public";
    await assert.rejects(
      storage.writeBackupFile("fixture.edabackup", Buffer.from("data")),
      /local o blob/,
    );
    assert.equal(writes, 0);
  }));

test("Una lectura privada fallida no cae a almacenamiento público ni al disco", () =>
  withEnvironment({ VERCEL: "1", BACKUP_STORAGE: "blob" }, async () => {
    for (const failure of [
      null,
      { statusCode: 403 },
      { statusCode: 200, stream: null },
    ]) {
      let requests = 0;
      const storage = modules({
        "node:fs/promises": unavailableFilesystem,
        "@vercel/blob": {
          put: async () => {
            throw new Error("No debe escribir");
          },
          get: async (_pathname, options) => {
            requests++;
            assert.equal(options.access, "private");
            return failure;
          },
        },
      })("lib/backup-storage.ts");
      await assert.rejects(
        storage.readBackupFile("blob:backups/fixture.edabackup"),
        /almacenamiento privado/,
      );
      assert.equal(requests, 1);
    }
  }));

test("Las rutas maliciosas de archivos se rechazan sin acceder a Blob ni al disco", async () => {
  let requests = 0;
  const storage = modules({
    "node:fs/promises": unavailableFilesystem,
    "@vercel/blob": {
      put: async () => {
        requests++;
      },
      get: async () => {
        requests++;
      },
    },
  })("lib/backup-storage.ts");
  for (const name of [
    "../secret.edabackup",
    "/fixture.edabackup",
    "fixture.json",
    "fixture.edabackup/secret",
  ]) {
    await assert.rejects(
      storage.writeBackupFile(name, Buffer.from("data")),
      /Nombre de respaldo inválido/,
    );
    await assert.rejects(storage.readBackupFile(name), /Ruta inválida/);
    await assert.rejects(
      storage.readBackupFile("blob:backups/" + name),
      /Ruta inválida/,
    );
  }
  assert.equal(requests, 0);
});

test("El modo local conserva permisos privados y acceso a respaldos anteriores sin tocar un servicio externo", () =>
  withEnvironment(
    {
      VERCEL: undefined,
      BACKUP_STORAGE: "local",
      APP_DATA_DIR: "private-data-fixture",
    },
    async () => {
      const payload = Buffer.from("encrypted-local-backup-fixture");
      const calls = [];
      const storage = modules({
        "@vercel/blob": {
          put: async () => {
            throw new Error("No debe contactar Blob");
          },
          get: async () => {
            throw new Error("No debe contactar Blob");
          },
        },
        "node:fs/promises": {
          mkdir: async (directory, options) => {
            calls.push({ operation: "mkdir", directory, options });
          },
          writeFile: async (filename, data, options) => {
            calls.push({ operation: "write", filename, data, options });
          },
          readFile: async (filename) => {
            calls.push({ operation: "read", filename });
            return payload;
          },
        },
      })("lib/backup-storage.ts");
      assert.equal(
        await storage.writeBackupFile("legacy.edabackup", payload),
        "legacy.edabackup",
      );
      const recovered = await storage.readBackupFile("legacy.edabackup");
      assert.deepEqual(recovered.data, payload);
      assert.equal(calls[1].options.flag, "wx");
      assert.equal(calls[1].options.mode, 0o600);
      assert.equal(
        calls[1].filename,
        path.resolve("private-data-fixture", "backups", "legacy.edabackup"),
      );
      assert.equal(calls[2].filename, calls[1].filename);
    },
  ));

// El contexto del ayudante general no incluye Blob. Esta ruta usa el Blob real
// de Node para verificar la respuesta de streaming sin modificar otros archivos.
function backupRoute(dependencies) {
  const require = createRequire(import.meta.url);
  const filename = path.resolve(
    import.meta.dirname,
    "../app/api/respaldos/[id]/route.ts",
  );
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  const loaded = { exports: {} };
  vm.runInNewContext(
    code,
    {
      module: loaded,
      exports: loaded.exports,
      require: (name) => dependencies[name] ?? require(name),
      Request,
      Response,
      Blob,
      Buffer,
      Uint8Array,
    },
    { filename },
  );
  return loaded.exports;
}

function backupHarness(role = "Admin", valid = true) {
  const payload = Buffer.from("encrypted-private-download-fixture");
  let reads = 0;
  const record = {
    id: "backup",
    archivo: "blob:backups/fixture.edabackup",
    sha256: createHash("sha256")
      .update(valid ? payload : Buffer.from("different"))
      .digest("hex"),
  };
  const load = modules({
    "@/lib/auth": {
      auth: async () => (role ? { user: { id: "user", role } } : null),
    },
    "@/lib/prisma": {
      prisma: {
        usuario: {
          findUnique: async () => ({
            id: "user",
            activo: true,
            rol: { nombre: role },
          }),
        },
        respaldo: {
          findUnique: async () => {
            reads++;
            return record;
          },
        },
      },
    },
    "@/lib/backup-storage": {
      readBackupFile: async (location) => {
        assert.equal(location, record.archivo);
        return { name: "fixture.edabackup", data: payload };
      },
    },
  });
  return {
    payload,
    get reads() {
      return reads;
    },
    route: backupRoute({
      "@/lib/api": load("lib/api.ts"),
      "@/lib/backups": load("lib/backups.ts"),
    }),
  };
}

test("La descarga privada exige administrador antes de consultar el respaldo", async () => {
  for (const [role, status] of [
    [null, 401],
    ["Propietario", 403],
    ["Inquilino", 403],
    ["Guardia", 403],
  ]) {
    const harness = backupHarness(role);
    const response = await harness.route.GET(request({}, "GET"), {
      params: Promise.resolve({ id: "backup" }),
    });
    assert.equal(response.status, status);
    assert.equal(harness.reads, 0);
  }
});

test("Una descarga autorizada transmite los bytes verificados sin revelar la ruta privada", async () => {
  const harness = backupHarness();
  const response = await harness.route.GET(request({}, "GET"), {
    params: Promise.resolve({ id: "backup" }),
  });
  assert.equal(response.status, 200);
  assert.ok(response.body, "El respaldo se transmite como un stream");
  assert.equal(
    response.headers.get("content-type"),
    "application/octet-stream",
  );
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(
    response.headers.get("content-disposition"),
    'attachment; filename="fixture.edabackup"',
  );
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), harness.payload);
  assert.equal(harness.reads, 1);
});

test("La descarga rechaza bytes que no coinciden con la huella guardada", async () => {
  const harness = backupHarness("Admin", false);
  // La API registra el error de integridad; se captura localmente para que la
  // prueba no genere ruido ni intercepte los registros de otros procesos.
  const errors = [];
  const realError = console.error;
  console.error = (...args) => errors.push(args);
  try {
    const response = await harness.route.GET(request({}, "GET"), {
      params: Promise.resolve({ id: "backup" }),
    });
    assert.equal(response.status, 500);
    assert.equal((await response.json()).error, "Error interno del servidor");
    assert.ok(
      errors.some((args) =>
        String(args[1]).includes("El archivo de respaldo cambió"),
      ),
    );
  } finally {
    console.error = realError;
  }
});

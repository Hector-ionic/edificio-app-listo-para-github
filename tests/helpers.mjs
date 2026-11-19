import fs from "node:fs"
import path from "node:path"
import vm from "node:vm"
import { createRequire } from "node:module"
import ts from "typescript"

const dependency = createRequire(import.meta.url)
const root = path.resolve(import.meta.dirname, "..")

// Ejecuta el código real con dependencias explícitas; nunca carga credenciales ni una BD real.
export function modules(overrides = {}) {
  const cache = new Map()
  const mocks = {
    "@/lib/auth": { auth: async () => null },
    "@/lib/prisma": { prisma: new Proxy({}, { get() { throw new Error("Acceso inesperado a base de datos") } }) },
    "@/lib/email": {},
    "@/lib/mail": {},
    ...overrides,
  }
  function load(file) {
    const absolute = path.resolve(root, file)
    if (cache.has(absolute)) return cache.get(absolute).exports
    const code = ts.transpileModule(fs.readFileSync(absolute, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
    }).outputText
    const loadedModule = { exports: {} }
    cache.set(absolute, loadedModule)
    const resolve = name => {
      if (Object.hasOwn(mocks, name)) return mocks[name]
      if (name.startsWith("@/")) return load(name.slice(2) + ".ts")
      return dependency(name)
    }
    vm.runInNewContext(code, {
      module: loadedModule, exports: loadedModule.exports, require: resolve, process, console,
      Request, Response, URL, URLSearchParams, Date, Intl, Buffer, TextEncoder, setTimeout, clearTimeout,
    }, { filename: absolute })
    return loadedModule.exports
  }
  return load
}

export function actor(role = "Admin", db = {}) {
  return modules({
    "@/lib/auth": { auth: async () => ({ user: { id: "user", role } }) },
    "@/lib/prisma": { prisma: {
      ...db,
      usuario: { findUnique: async () => ({ id: "user", activo: true, propietarioId: role === "Propietario" ? "owner" : null, rol: { nombre: role } }), ...db.usuario },
      $transaction: async fn => fn(db),
    } },
  })
}

export function request(body, method = "POST", url = "http://localhost/api/test") {
  return new Request(url, { method, headers: { "Content-Type": "application/json" }, ...(method !== "GET" ? { body: JSON.stringify(body) } : {}) })
}

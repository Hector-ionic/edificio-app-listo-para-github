import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import ts from "typescript";
import { PDFDocument, PDFArray, PDFName, decodePDFRawStream } from "pdf-lib";
import { actor, modules, request } from "./helpers.mjs";

function emptyReport() {
  return {
    version: 2,
    mes: 10,
    anio: 2026,
    alcance:
      "Importes orientativos y registro documental. Los pagos se realizan fuera del sistema.",
    totalCalculado: 0,
    aguaVariable: 0,
    cargosFijosAgua: 0,
    gastosDistribuidos: 0,
    gastosAprobados: 0,
    gastosPendientes: 0,
    consumoM3: 0,
    expensas: 0,
    unidadesResidenciales: 0,
    lecturasRegistradas: 0,
    lecturasPendientes: 0,
    unidadesConAlquilerEnMes: 0,
    comprobantes: {
      recibidos: 0,
      archivados: 0,
      pendientesRevision: 0,
      requierenCorreccion: 0,
      unidadesSinDocumento: 0,
    },
    gastos: [],
    unidades: [],
    reservas: 0,
    mantenimientosCompletados: 0,
    incidencias: 0,
    calculadoEn: "2026-10-07T01:30:00.000Z",
  };
}
function populatedReport(count = 4) {
  const rows = Array.from({ length: count }, (_, index) => ({
    unidad: "Unidad DEMO-" + String(index + 1).padStart(3, "0"),
    consumoM3: 8.5,
    aguaVariable: 21.25,
    cargoFijoAgua: 4,
    gastosComunes: 33.33,
    importeOrientativo: 58.58,
    comprobantes: index % 2 ? 1 : 0,
    archivados: index % 2 ? 1 : 0,
    pendientesRevision: 0,
    requierenCorreccion: 0,
    desgloseDisponible: true,
  }));
  return {
    ...emptyReport(),
    totalCalculado: Math.round(count * 58.58 * 100) / 100,
    aguaVariable: count * 21.25,
    cargosFijosAgua: count * 4,
    gastosDistribuidos: Math.round(count * 33.33 * 100) / 100,
    gastosAprobados: 133.32,
    gastosPendientes: 50,
    consumoM3: count * 8.5,
    expensas: count,
    unidadesResidenciales: count + 1,
    lecturasRegistradas: count,
    lecturasPendientes: 1,
    unidadesConAlquilerEnMes: 1,
    comprobantes: {
      recibidos: Math.floor(count / 2),
      archivados: Math.floor(count / 2),
      pendientesRevision: 0,
      requierenCorreccion: 0,
      unidadesSinDocumento: Math.ceil(count / 2),
    },
    gastos: [
      {
        servicio: "Limpieza",
        descripcion: "Limpieza de áreas comunes y salón",
        monto: 133.32,
        referencia: "REC-DEMO-01",
        aprobado: true,
      },
      {
        servicio: "Mantenimiento",
        descripcion: "Revisión de ascensor pendiente de aprobación",
        monto: 50,
        referencia: null,
        aprobado: false,
      },
    ],
    unidades: rows,
    reservas: 2,
    mantenimientosCompletados: 1,
    incidencias: 3,
    // Estos datos ajenos al contrato jamás deben imprimirse ni utilizarse como ingresos.
    propietario: {
      email: "sensitive-fixture@example.test",
      documentoIdentidad: "SENSITIVE-ID-FIXTURE",
    },
    ingresos: 999999,
    montoPagado: 888888,
    saldoPendiente: 777777,
  };
}
// pdf-lib comprueba objetos con instanceof: el generador debe ejecutarse en el
// mismo entorno que esa dependencia. Se conserva el aislamiento de BD/auth de helpers.
const pdfDependency = createRequire(import.meta.url);
const pdfFile = path.resolve(import.meta.dirname, "../lib/monthly-report-pdf.ts");
const pdfSource = ts.transpileModule(readFileSync(pdfFile, "utf8"), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true,
  },
}).outputText;
const safeModules = modules();
const pdfModule = { exports: {} };
new Function("module", "exports", "require", pdfSource)(
  pdfModule,
  pdfModule.exports,
  (name) =>
    name.startsWith("@/")
      ? safeModules(name.slice(2) + ".ts")
      : pdfDependency(name),
);
const render = pdfModule.exports.renderMonthlyReportPdf;
async function inspect(bytes) {
  const pdf = await PDFDocument.load(bytes);
  const pages = pdf.getPages().map((page) => {
    const contents = page.node.Contents();
    const streams =
      contents instanceof PDFArray
        ? contents.asArray().map((reference) => pdf.context.lookup(reference))
        : [contents];
    const operators = streams
      .map((stream) =>
        Buffer.from(decodePDFRawStream(stream).decode()).toString(),
      )
      .join("\n");
    const text = [...operators.matchAll(/<([0-9a-f]+)>\s*Tj/gi)]
      .map((match) => Buffer.from(match[1], "hex").toString("latin1"))
      .join("\n");
    return {
      text,
      operators,
      width: page.getWidth(),
      height: page.getHeight(),
    };
  });
  return { pdf, pages, text: pages.map((page) => page.text).join("\n") };
}

test("El reporte se descarga como PDF auténtico, formal y completo en A4 horizontal", async () => {
  const bytes = await render(populatedReport());
  assert.equal(Buffer.from(bytes).subarray(0, 5).toString(), "%PDF-");
  const { pdf, pages, text } = await inspect(bytes);
  assert.match(pdf.getTitle(), /HABINEXO.*Octubre 2026/);
  assert.equal(pdf.getCreationDate().toISOString(), "2026-10-07T01:30:00.000Z");
  assert.match(text, /6\/10\/26.*21:30.*Bolivia/);
  for (const expected of [
    "Resumen del período",
    "Servicios y gastos comunes",
    "Cálculo publicado por unidad",
    "Respaldo documental por unidad",
    "REC-DEMO-01",
    "Por aprobar",
    "234,32",
    "58,58",
    "33,33",
    "áreas comunes y salón",
  ])
    assert.ok(text.includes(expected), expected);
  assert.ok(bytes.byteLength < 4 * 1024 * 1024);
  for (const [index, page] of pages.entries()) {
    assert.ok(
      Math.abs(page.width - 841.89) < 0.01 &&
        Math.abs(page.height - 595.28) < 0.01,
    );
    assert.match(page.text, /HABINEXO/);
    assert.ok(
      page.text.includes("Página " + (index + 1) + " de " + pages.length),
    );
  }
  assert.equal(pdf.catalog.get(PDFName.of("OpenAction")), undefined);
});

test("El período vacío muestra ausencia de registros sin inventar cálculos o comprobantes", async () => {
  const { pdf, text } = await inspect(await render(emptyReport()));
  assert.equal(pdf.getPageCount(), 1);
  assert.match(text, /Sin registros de cálculos publicados/);
  assert.match(
    text.replace(/\s+/g, " "),
    /no se generan importes estimados ni comprobantes ficticios/,
  );
  assert.match(text, /Comprobantes recibidos: 0/);
  assert.ok(!text.includes("Unidad DEMO"));
});

test("El reporte ignora saldos, pagos e información personal que no forman parte de sus campos", async () => {
  const { text } = await inspect(await render(populatedReport()));
  for (const prohibited of [
    "sensitive-fixture@example.test",
    "SENSITIVE-ID-FIXTURE",
    "999.999",
    "888.888",
    "777.777",
    "Ingresos",
    "Total pagado",
    "Saldo pendiente",
  ])
    assert.ok(!text.includes(prohibited), prohibited);
  assert.match(text, /Los pagos se realizan fuera de HABINEXO/);
  assert.match(
    text,
    /Archivar un comprobante no confirma una operación bancaria/,
  );
});

test("Una descripción muy alta continúa íntegra entre páginas y conserva los encabezados", async () => {
  const data = populatedReport(80);
  const longText =
    "Inicio-detalle " +
    "áreas comunes, ascensor y revisión técnica ".repeat(500) +
    " FINAL-DETALLE-UNICO";
  data.gastos[0].descripcion = longText;
  data.gastos[0].referencia = "REF-SIN-ESPACIOS-" + "R".repeat(800);
  const { pdf, pages, text } = await inspect(await render(data));
  assert.ok(pdf.getPageCount() > 6);
  assert.ok(text.includes("FINAL-DETALLE-UNICO"));
  assert.equal((text.replace(/\s+/g, " ").match(/revisión técnica/g) ?? []).length, 500);
  for (const page of pages.filter((page) =>
    page.text.includes("Servicios y gastos comunes (continuación)"),
  )) {
    assert.match(page.text, /Servicio/);
    assert.match(page.text, /Detalle/);
    assert.match(page.text, /Importe del edificio/);
  }
  assert.ok(text.includes("Unidad DEMO-080"));
});

test("Los caracteres españoles y textos de usuario se dibujan como texto sin acciones ejecutables", async () => {
  const data = populatedReport(1);
  data.gastos[0].descripcion =
    "Mañana: revisión – área común “salón” 😀 <script>alert(1)</script>";
  const { pdf, text } = await inspect(await render(data));
  assert.match(
    text,
    /Mañana: revisión - área común "salón" \? <script>alert\(1\)<\/script>/,
  );
  assert.equal(pdf.catalog.get(PDFName.of("OpenAction")), undefined);
  assert.equal(pdf.catalog.get(PDFName.of("AA")), undefined);
});

test("Los datos excesivos fallan expresamente y no producen un PDF truncado", async () => {
  const data = populatedReport(1);
  data.gastos[0].descripcion = "x".repeat(200001);
  await assert.rejects(render(data), { status: 413 });
});

test("El endpoint exige administrador antes de consultar o generar datos del PDF", async () => {
  let queries = 0;
  const load = (role) =>
    modules({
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
        },
      },
      "@/lib/monthly-reports": {
        monthlyReportData: async () => {
          queries++;
          throw new Error("No debe consultar datos sin Admin");
        },
      },
    })("app/api/informes/route.ts");
  for (const [role, status] of [
    [null, 401],
    ["Propietario", 403],
    ["Inquilino", 403],
    ["Guardia", 403],
  ]) {
    const response = await load(role).GET(
      request(
        {},
        "GET",
        "https://example.test/api/informes?mes=10&anio=2026&formato=pdf",
      ),
    );
    assert.equal(response.status, status);
  }
  assert.equal(queries, 0);
});

test("La descarga autorizada tiene cabeceras PDF y no guarda reportes ni altera la base", async () => {
  let reads = 0;
  const load = modules({
    "@/lib/monthly-report-pdf": { renderMonthlyReportPdf: render },
    "@/lib/auth": {
      auth: async () => ({ user: { id: "user", role: "Admin" } }),
    },
    "@/lib/prisma": {
      prisma: {
        usuario: {
          findUnique: async () => ({
            id: "user",
            activo: true,
            rol: { nombre: "Admin" },
          }),
        },
      },
    },
    "@/lib/monthly-reports": {
      monthlyReportData: async (mes, anio) => {
        assert.equal(mes, 10);
        assert.equal(anio, 2026);
        reads++;
        return populatedReport();
      },
      generateMonthlyReport: async () => {
        throw new Error("GET no debe escribir en la base");
      },
    },
  });
  const response = await load("app/api/informes/route.ts").GET(
    request(
      {},
      "GET",
      "https://example.test/api/informes?mes=10&anio=2026&formato=pdf",
    ),
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "application/pdf");
  assert.equal(
    response.headers.get("content-disposition"),
    'attachment; filename="habinexo-expensas-2026-10.pdf"',
  );
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(
    Buffer.from(await response.arrayBuffer())
      .subarray(0, 5)
      .toString(),
    "%PDF-",
  );
  assert.equal(reads, 1);
});

test("Solicitar PDF sin un período válido se rechaza antes de leer datos", async () => {
  const route = actor("Admin")("app/api/informes/route.ts");
  for (const query of [
    "formato=pdf",
    "mes=13&anio=2026&formato=pdf",
    "mes=1&anio=wrong&formato=pdf",
  ]) {
    assert.equal(
      (
        await route.GET(
          request({}, "GET", "https://example.test/api/informes?" + query),
        )
      ).status,
      400,
    );
  }
});

// Sólo genera muestras sintéticas cuando se pide expresamente la revisión visual.
if (process.env.PDF_QA_DIR) {
  const directory = path.resolve(process.env.PDF_QA_DIR);
  await fs.mkdir(directory, { recursive: true });
  const stress = populatedReport(20);
  stress.gastos[0].descripcion =
    "Inicio de detalle largo. " +
    "Revisión técnica del ascensor y limpieza de áreas comunes. ".repeat(160) +
    "FIN DEL DETALLE";
  await fs.writeFile(
    path.join(directory, "populated.pdf"),
    await render(populatedReport()),
  );
  await fs.writeFile(path.join(directory, "stress.pdf"), await render(stress));
  await fs.writeFile(
    path.join(directory, "empty.pdf"),
    await render(emptyReport()),
  );
}

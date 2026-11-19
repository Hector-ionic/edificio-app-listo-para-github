import test from "node:test";
import assert from "node:assert/strict";
import { actor, modules, request } from "./helpers.mjs";

const quiet = {
  audit: async () => {},
  notifyUsers: async () => {},
  adminIds: async () => [],
  ownerIds: async () => [],
};
const receiptDb = (overrides = {}) => ({
  expensa: {
    findFirst: async () => ({ id: "e", unidadId: "u", mes: 10, anio: 2026 }),
  },
  comprobanteExpensa: {
    findFirst: async () => null,
    create: async ({ data }) => ({
      ...data,
      id: "c",
      estado: "PENDIENTE_REVISION",
    }),
  },
  ...overrides,
});
function financialModules(db, role = "Admin", extra = {}) {
  const account = {
    id: "user",
    activo: true,
    propietarioId: role === "Propietario" ? "owner" : null,
    inquilinoId: role === "Inquilino" ? "tenant" : null,
    rol: { nombre: role },
  };
  db.usuario ??= { findUnique: async () => account };
  return modules({
    "@/lib/auth": { auth: async () => ({ user: { id: "user", role } }) },
    "@/lib/prisma": { prisma: { ...db, $transaction: async (fn) => fn(db) } },
    "@/lib/notifications": quiet,
    ...extra,
  });
}
const contextMock = {
  getResidentContext: async () => ({
    units: [{ unidadId: "u" }],
    usuarioId: "user",
    role: "Inquilino",
  }),
  residentExpenseWhere: () => ({ unidadId: "u" }),
  residentUserIds: async () => ["user"],
};
function receiptRequest(
  fields = {},
  content = "%PDF-1.4\nreal document",
  mime = "application/pdf",
) {
  const form = new FormData();
  form.set("expensaId", "e");
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  form.set("archivo", new Blob([content], { type: mime }), "comprobante.pdf");
  return new Request("http://localhost/api/finanzas/comprobantes", {
    method: "POST",
    body: form,
  });
}
function issuance(db) {
  return modules({
    "@/lib/transaction": { serializable: async (fn) => fn(db) },
    "@/lib/notifications": quiet,
    "@/lib/resident-access": contextMock,
  })("lib/expense-issuance.ts");
}
const approved = {
  id: "global",
  tarifaAguaM3: 2.5,
  cargoFijoAgua: 4,
  montoExpensaBase: 100,
  tarifaConfirmada: true,
  fuenteTarifa: "Acta y factura general",
  fechaAprobacion: new Date("2026-10-01T00:00:00Z"),
};
function issuanceDb(
  config = approved,
  gastos = [
    {
      id: "g",
      categoria: "LIMPIEZA",
      descripcion: "Limpieza mensual",
      monto: 100,
      aprobado: true,
    },
  ],
) {
  const created = [];
  return {
    created,
    db: {
      $queryRaw: async () => [],
      configuracionFinanciera: { findFirst: async () => config },
      unidad: {
        findMany: async ({ where }) => {
          assert.equal(where.tipoUnidad.not, "AREA_COMUN");
          return [
            { id: "a", numeroNombre: "A", coeficienteExpensas: 1 },
            { id: "b", numeroNombre: "B", coeficienteExpensas: 2 },
            { id: "c", numeroNombre: "C", coeficienteExpensas: 3 },
          ];
        },
      },
      lecturaAgua: {
        findMany: async () =>
          ["a", "b", "c"].map((unidadId) => ({
            id: "reading-" + unidadId,
            unidadId,
            consumoM3: 10,
          })),
      },
      gastoComun: {
        findMany: async ({ where }) => {
          assert.equal(where.aprobado, true);
          return gastos;
        },
      },
      expensa: {
        findMany: async () => [],
        create: async ({ data }) => {
          created.push(data);
          return { ...data, id: "expense-" + data.unidadId };
        },
      },
    },
  };
}

test("El cálculo separa consumo, parte fija y gastos comunes sin importes inventados", () => {
  const { calculateExpense, DEFAULT_FINANCIAL_CONFIG } =
    modules()("lib/finanzas.ts");
  assert.equal(DEFAULT_FINANCIAL_CONFIG.tarifaConfirmada, false);
  assert.equal(DEFAULT_FINANCIAL_CONFIG.tarifaAguaM3, 0);
  const expense = calculateExpense(8.5, {
    tarifaAguaM3: 2.5,
    cargoFijoAgua: 4,
    montoExpensaBase: 100,
  });
  assert.equal(expense.montoAgua, 21.25);
  assert.equal(expense.cargoFijoAgua, 4);
  assert.equal(expense.montoMantenimiento, 100);
  assert.equal(expense.montoTotal, 125.25);
});

test("El prorrateo conserva exactamente el gasto común con fracciones de centavo", () => {
  const { distributeCommonExpense } = modules()("lib/finanzas.ts");
  const equal = distributeCommonExpense(
    0.01,
    ["c", "a", "b"].map((id) => ({ id, coeficienteExpensas: 1 })),
  );
  assert.equal(equal.get("a"), 0.01);
  assert.equal(equal.get("b"), 0);
  assert.equal(equal.get("c"), 0);
  const weighted = distributeCommonExpense(100, [
    { id: "a", coeficienteExpensas: 1 },
    { id: "b", coeficienteExpensas: 2 },
    { id: "c", coeficienteExpensas: 3 },
  ]);
  assert.equal(
    [...weighted.values()].reduce(
      (sum, value) => sum + Math.round(value * 100),
      0,
    ),
    10000,
  );
  assert.equal(weighted.get("c"), 50);
  assert.throws(() =>
    distributeCommonExpense(100, [{ id: "u", coeficienteExpensas: 0 }]),
  );
});

test("Publicar usa solo gastos aprobados y conserva el detalle y tarifa del período", async () => {
  const { db, created } = issuanceDb();
  const result = await issuance(db).issueExpenses(10, 2026);
  assert.equal(result.generadas, 3);
  assert.equal(
    created.reduce(
      (sum, item) => sum + Math.round(item.montoMantenimiento * 100),
      0,
    ),
    10000,
  );
  assert.ok(
    created.every(
      (item) =>
        item.cargoFijoAgua === 4 &&
        item.tarifaAguaM3 === 2.5 &&
        item.montoAgua === 25,
    ),
  );
  assert.equal(created[2].desglose.conceptos[0].montoUnidad, 50);
  assert.equal(created[0].desglose.metodo, "GASTOS_MENSUALES_POR_COEFICIENTE");
  assert.equal(created[0].desglose.fuenteTarifa, approved.fuenteTarifa);
});

test("La cuota fija se aplica sola cuando el período no contiene gastos aprobados", async () => {
  const { db, created } = issuanceDb(approved, []);
  await issuance(db).issueExpenses(10, 2026);
  assert.ok(
    created.every(
      (item) => item.montoMantenimiento === 100 && item.montoTotal === 129,
    ),
  );
  assert.equal(created[0].desglose.metodo, "CUOTA_COMUN_FIJA");
});

test("No se publica con tarifa sin aprobación ni factura/criterio respaldado", async () => {
  for (const config of [
    null,
    { ...approved, tarifaConfirmada: false },
    { ...approved, fuenteTarifa: "" },
    { ...approved, fechaAprobacion: null },
  ]) {
    const { db, created } = issuanceDb(config);
    await assert.rejects(issuance(db).issueExpenses(10, 2026), { status: 400 });
    assert.equal(created.length, 0);
  }
});

test("Una lectura faltante impide publicar todo el período", async () => {
  const { db, created } = issuanceDb();
  db.lecturaAgua.findMany = async () => [];
  await assert.rejects(issuance(db).issueExpenses(10, 2026), { status: 400 });
  assert.equal(created.length, 0);
});

test("La emisión repetida conserva cálculos históricos y no redistribuye períodos parciales", async () => {
  const { db, created } = issuanceDb();
  db.expensa.findMany = async () => [
    { unidadId: "a" },
    { unidadId: "b" },
    { unidadId: "c" },
  ];
  assert.equal((await issuance(db).issueExpenses(10, 2026)).generadas, 0);
  db.expensa.findMany = async () => [{ unidadId: "a" }];
  await assert.rejects(issuance(db).issueExpenses(10, 2026), { status: 409 });
  assert.equal(created.length, 0);
});

test("El primer registro permite la lectura anterior real y calcula solo la diferencia", async () => {
  let saved;
  const db = {
    unidad: { findUnique: async () => ({ tipoUnidad: "DEPARTAMENTO" }) },
    lecturaAgua: {
      findUnique: async () => null,
      findFirst: async () => null,
      upsert: async ({ create }) => {
        saved = create;
      },
    },
    expensa: { findUnique: async () => null },
  };
  const route = actor("Admin", db)("app/api/finanzas/lecturas/route.ts");
  const response = await route.POST(
    request([
      {
        unidadId: "u",
        mes: 10,
        anio: 2026,
        lecturaAnterior: 120,
        lecturaActual: 128.5,
      },
    ]),
  );
  assert.equal(response.status, 200);
  assert.equal(saved.consumoM3, 8.5);
});

test("El registro conserva la continuidad y rechaza valores previos distintos", async () => {
  let writes = 0;
  const db = {
    unidad: { findUnique: async () => ({ tipoUnidad: "DEPARTAMENTO" }) },
    lecturaAgua: {
      findUnique: async ({ where }) =>
        where.unidadId_mes_anio.mes === 9 ? { lecturaActual: 120 } : null,
      upsert: async () => {
        writes++;
      },
    },
    expensa: { findUnique: async () => null },
  };
  const response = await actor(
    "Admin",
    db,
  )("app/api/finanzas/lecturas/route.ts").POST(
    request([
      {
        unidadId: "u",
        mes: 10,
        anio: 2026,
        lecturaAnterior: 0,
        lecturaActual: 128.5,
      },
    ]),
  );
  assert.equal(response.status, 409);
  assert.equal(writes, 0);
});

test("El OCR exige la lectura anterior inicial en lugar de suponer cero", async () => {
  const db = {
    lecturaPropuesta: {
      findUnique: async () => ({
        id: "p",
        estado: "PENDIENTE",
        unidadId: "u",
        mes: 10,
        anio: 2026,
        lectura: 128.5,
      }),
    },
    expensa: { findUnique: async () => null },
    lecturaAgua: {
      findFirst: async () => null,
      findUnique: async () => null,
      upsert: async () => {
        throw new Error("No debe guardar sin lectura previa");
      },
    },
  };
  const response = await actor(
    "Admin",
    db,
  )("app/api/finanzas/lecturas/propuestas/[id]/route.ts").PATCH(
    request({ aprobar: true }, "PATCH"),
    { params: Promise.resolve({ id: "p" }) },
  );
  assert.equal(response.status, 400);
});

test("El comprobante guarda archivo real y nunca crea pagos ni altera el cálculo", async () => {
  let stored;
  const db = receiptDb();
  db.comprobanteExpensa.create = async ({ data }) => {
    stored = data;
    return { ...data, id: "c" };
  };
  const response = await financialModules(db)(
    "app/api/finanzas/comprobantes/route.ts",
  ).POST(receiptRequest({ referencia: "REC-105" }));
  assert.equal(response.status, 201);
  assert.equal(
    Buffer.from(stored.archivoDatos, "base64").toString(),
    "%PDF-1.4\nreal document",
  );
  assert.equal(stored.archivoSha256.length, 64);
  assert.equal(stored.usuarioId, "user");
  assert.equal(stored.monto, undefined);
  assert.equal(stored.metodoPago, undefined);
});

test("Un archivo repetido o una extensión que no corresponde al contenido se rechaza", async () => {
  let writes = 0;
  const db = receiptDb();
  db.comprobanteExpensa.create = async () => {
    writes++;
  };
  db.comprobanteExpensa.findFirst = async () => ({ id: "exists" });
  const route = financialModules(db)("app/api/finanzas/comprobantes/route.ts");
  assert.equal((await route.POST(receiptRequest())).status, 409);
  assert.equal((await route.POST(receiptRequest({}, "not a pdf"))).status, 400);
  assert.equal(writes, 0);
});

test("La carga de comprobantes rechaza campos de cobro y archivos sobredimensionados", async () => {
  const route = financialModules(receiptDb())(
    "app/api/finanzas/comprobantes/route.ts",
  );
  assert.equal(
    (
      await route.POST(
        receiptRequest({ monto: "100", metodoPago: "TRANSFERENCIA" }),
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await route.POST(
        receiptRequest({}, "%PDF-" + "x".repeat(4 * 1024 * 1024)),
      )
    ).status,
    400,
  );
  assert.equal(
    (await route.POST(request({ expensaId: "e", comprobanteRef: "ref" })))
      .status,
    400,
  );
});

test("La revisión documental exige motivos al pedir corrección y no cambia saldos", async () => {
  let review;
  const db = receiptDb({
    comprobanteExpensa: {
      findUnique: async () => ({ id: "c", usuarioId: "resident" }),
      update: async ({ data }) => {
        review = data;
        return { ...data, id: "c" };
      },
    },
  });
  const route = financialModules(db)("app/api/finanzas/comprobantes/route.ts");
  assert.equal(
    (
      await route.PATCH(
        request(
          { id: "c", estado: "REQUIERE_CORRECCION", notaRevision: "" },
          "PATCH",
        ),
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await route.PATCH(
        request(
          { id: "c", estado: "ARCHIVADO", notaRevision: "Documento legible" },
          "PATCH",
        ),
      )
    ).status,
    200,
  );
  assert.equal(review.estado, "ARCHIVADO");
  assert.equal(review.revisadoPor, "user");
  assert.equal(review.validado, undefined);
});

test("Un comprobante de exactamente 4 MB se admite; un byte adicional se rechaza antes de guardar", async () => {
  let writes = 0;
  const db = receiptDb();
  db.comprobanteExpensa.create = async ({ data }) => {
    writes++;
    assert.equal(
      Buffer.from(data.archivoDatos, "base64").length,
      4 * 1024 * 1024,
    );
    return {
      id: "c",
      archivoNombre: data.archivoNombre,
      estado: "PENDIENTE_REVISION",
    };
  };
  const route = financialModules(db)("app/api/finanzas/comprobantes/route.ts");
  const exact = receiptRequest({}, "%PDF-" + "x".repeat(4 * 1024 * 1024 - 5));
  assert.ok(
    (await exact.clone().arrayBuffer()).byteLength < 4500000,
    "El formulario completo cabe en el límite de Vercel",
  );
  const accepted = await route.POST(exact);
  assert.equal(accepted.status, 201);
  assert.ok(
    (await accepted.arrayBuffer()).byteLength < 1024,
    "La respuesta sólo contiene metadatos",
  );
  const rejected = await route.POST(
    receiptRequest({}, "%PDF-" + "x".repeat(4 * 1024 * 1024 - 4)),
  );
  assert.equal(rejected.status, 400);
  assert.match((await rejected.json()).error, /4 MB/);
  assert.equal(writes, 1);
});

test("Los residentes no revisan comprobantes ni cargan archivos para unidades ajenas", async () => {
  const db = receiptDb({ expensa: { findFirst: async () => null } });
  const route = financialModules(db, "Propietario", {
    "@/lib/resident-access": contextMock,
  })("app/api/finanzas/comprobantes/route.ts");
  assert.equal(
    (
      await route.PATCH(
        request({ id: "c", estado: "ARCHIVADO", notaRevision: "" }, "PATCH"),
      )
    ).status,
    403,
  );
  assert.equal((await route.POST(receiptRequest())).status, 403);
});

test("El listado y la descarga de un inquilino limitan el respaldo a su autor y alquiler vigente", async () => {
  const seen = [];
  const db = receiptDb({
    alquiler: { findFirst: async () => ({ id: "active" }) },
    comprobanteExpensa: {
      findMany: async (args) => {
        seen.push(args);
        return [];
      },
      findFirst: async (args) => {
        seen.push(args);
        return {
          archivoDatos: Buffer.from("%PDF-document").toString("base64"),
          archivoTipo: "application/pdf",
          archivoNombre: "documento.pdf",
        };
      },
    },
  });
  const load = financialModules(db, "Inquilino", {
    "@/lib/resident-access": contextMock,
  });
  assert.equal(
    (
      await load("app/api/finanzas/comprobantes/route.ts").GET(
        request({}, "GET"),
      )
    ).status,
    200,
  );
  const downloaded = await load(
    "app/api/finanzas/comprobantes/[id]/archivo/route.ts",
  ).GET(request({}, "GET"), { params: Promise.resolve({ id: "c" }) });
  assert.equal(downloaded.status, 200);
  assert.equal(downloaded.headers.get("cache-control"), "private, no-store");
  assert.equal(downloaded.headers.get("x-content-type-options"), "nosniff");
  for (const args of seen) {
    assert.equal(args.where.usuarioId, "user");
    assert.equal(args.where.expensa.unidadId, "u");
  }
});

test("Las rutas antiguas de cobro y conciliación quedan cerradas sin escribir dinero", async () => {
  const load = actor("Admin");
  const payments = load("app/api/finanzas/pagos/route.ts");
  for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"])
    assert.equal((await payments[method](request({}, method))).status, 410);
  const bank = load("app/api/finanzas/conciliacion/route.ts");
  for (const method of ["GET", "POST", "PATCH"])
    assert.equal((await bank[method](request({}, method))).status, 410);
  const internal = modules()("lib/bank-reconciliation.ts");
  await assert.rejects(internal.reconcileMovement("legacy"), { status: 410 });
  await assert.rejects(internal.importBankMovements({}, null), { status: 410 });
});

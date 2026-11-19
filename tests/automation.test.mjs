import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { actor, modules, request } from "./helpers.mjs";

const load = modules();
const policy = load("lib/automation-policy.ts");
const defaults = load("types/automatizacion.ts").DEFAULT_AUTOMATION;
const quiet = {
  audit: async () => {},
  notifyUsers: async () => {},
  adminIds: async () => [],
  ownerIds: async () => [],
};
const params = { params: Promise.resolve({ id: "item" }) };

test("Las reglas recuperan períodos y recordatorios tras una interrupción", () => {
  assert.equal(policy.currentPeriod(new Date("2027-01-01T02:00Z")).mes, 12);
  assert.equal(policy.previousPeriod(1, 2027).anio, 2026);
  assert.equal(
    policy
      .nextMaintenanceDate(new Date("2026-08-01Z"), 7, "2026-09-06")
      .toISOString()
      .slice(0, 10),
    "2026-09-12",
  );
  assert.equal(
    policy.reminderBucket("2026-09-10", "2026-09-08", 3, 7),
    "antes",
  );
  assert.equal(
    policy.reminderBucket("2026-09-10", "2026-09-19", 3, 7),
    "mora-7",
  );
  assert.equal(
    policy.reminderBucket("2026-09-10", "2026-09-25", 3, 7),
    "mora-14",
  );
  assert.equal(policy.reminderBucket("2026-09-10", "2026-09-01", 3, 7), null);
});

test("La firma bancaria rechaza datos alterados, vencidos o sin secreto", () => {
  const previous = process.env.BANK_WEBHOOK_SECRET;
  try {
    process.env.BANK_WEBHOOK_SECRET = "test-secret";
    const { validBankSignature } = load("lib/internal-auth.ts"),
      body = '{"movimientos":[]}',
      timestamp = String(Math.floor(Date.now() / 1000));
    const signature = createHmac("sha256", "test-secret")
      .update(timestamp + "." + body)
      .digest("hex");
    assert.equal(validBankSignature(body, signature, timestamp), true);
    assert.equal(validBankSignature(body + " ", signature, timestamp), false);
    assert.equal(
      validBankSignature(body, signature, String(Number(timestamp) - 301)),
      false,
    );
    assert.equal(validBankSignature(body, "xyz", timestamp), false);
    delete process.env.BANK_WEBHOOK_SECRET;
    assert.equal(validBankSignature(body, signature, timestamp), false);
  } finally {
    if (previous === undefined) delete process.env.BANK_WEBHOOK_SECRET;
    else process.env.BANK_WEBHOOK_SECRET = previous;
  }
});

test("La autorización interna rechaza Unicode malicioso sin lanzar errores", () => {
  const previous = process.env.AUTOMATION_TOKEN;
  try {
    process.env.AUTOMATION_TOKEN = "aaaa";
    const { validInternalToken } = load("lib/internal-auth.ts");
    assert.equal(validInternalToken("Bearer aaaa"), true);
    assert.equal(validInternalToken("Bearer áááá"), false);
    assert.equal(validInternalToken(null), false);
  } finally {
    if (previous === undefined) delete process.env.AUTOMATION_TOKEN;
    else process.env.AUTOMATION_TOKEN = previous;
  }
});

test("CSV bancario admite comillas y decimal con coma; rechaza moneda y columnas inválidas", () => {
  const { parseBankCsv } = load("lib/bank-csv.ts");
  const rows = parseBankCsv(
    'externoId;referencia;monto;fecha;moneda\n1;"A;B";"10,50";2026-09-06;BOB',
  );
  assert.equal(rows[0].referencia, "A;B");
  assert.equal(rows[0].monto, 10.5);
  for (const source of [
    "externoId,referencia,monto,fecha,moneda\n1,A,10,2026-02-30,BOB",
    "externoId,referencia,monto,fecha,moneda\n1,A,10,2026-09-06,USD",
    "externoId,referencia,monto,fecha,moneda\n1,A,-10,2026-09-06,BOB",
    "externoId,referencia,monto,fecha,fecha\n1,A,10,2026-09-06,BOB",
    'externoId,referencia,monto,fecha,moneda\n1,"A,10,2026-09-06,BOB',
  ])
    assert.throws(() => parseBankCsv(source));
  assert.ok(policy.csvCell("=HYPERLINK(test)").startsWith("\"'="));
});

test("Las tareas antiguas de conciliación e importación quedan bloqueadas", async () => {
  const bank = modules()("lib/bank-reconciliation.ts");
  await assert.rejects(bank.reconcileMovement("legacy", "admin", "payment"), {
    status: 410,
  });
  await assert.rejects(
    bank.importBankMovements({ origen: "CSV", movimientos: [] }, "admin"),
    { status: 410 },
  );
});
test("Dos motores simultáneos ejecutan una tarea una sola vez", async () => {
  let executions = 0;
  const job = {
    id: "job",
    clave: "test",
    tipo: "RECORDATORIOS",
    datos: {},
    estado: "PENDIENTE",
    intentos: 0,
    leaseToken: null,
    updatedAt: new Date(0),
  };
  const db = {
    configuracionAutomatizacion: {
      upsert: async () => defaults,
      update: async () => {},
    },
    tareaAutomatica: {
      upsert: async () => ({}),
      findFirst: async () => (job.estado === "PENDIENTE" ? { ...job } : null),
      updateMany: async ({ where, data }) => {
        if (
          (where.estado && where.estado !== job.estado) ||
          where.leaseToken !== job.leaseToken ||
          (where.updatedAt && where.updatedAt !== job.updatedAt)
        )
          return { count: 0 };
        Object.assign(job, data);
        return { count: 1 };
      },
    },
  };
  const mod = modules({
    "@/lib/prisma": { prisma: db },
    "@/lib/notifications": quiet,
    "@/lib/automation-jobs": {
      WaitForData: class extends Error {},
      runAutomationJob: async () => {
        executions++;
        await new Promise((r) => setTimeout(r, 5));
        return { ok: true };
      },
    },
  })("lib/automation.ts");
  await Promise.all([mod.runAutomationCycle(), mod.runAutomationCycle()]);
  assert.equal(executions, 1);
  assert.equal(job.estado, "COMPLETADA");
});

for (const kind of ["wait", "failure", "disabled"]) {
  test("Cola de tareas: " + kind, async () => {
    class WaitForData extends Error {}
    const settings = { ...defaults, respaldosAutomaticos: kind !== "disabled" };
    const job = {
      id: "job",
      clave: "test",
      tipo: "RESPALDO",
      datos: {},
      estado: "PENDIENTE",
      intentos: 4,
      leaseToken: null,
      updatedAt: new Date(0),
    };
    let searched = false,
      finalData;
    const db = {
      configuracionAutomatizacion: {
        upsert: async () => settings,
        update: async () => {},
      },
      tareaAutomatica: {
        upsert: async () => ({}),
        findFirst: async ({ where }) => {
          if (searched) return null;
          searched = true;
          return where.tipo.in.includes(job.tipo) ? job : null;
        },
        updateMany: async ({ data }) => {
          if (data.estado !== "EN_PROCESO") finalData = data;
          return { count: 1 };
        },
      },
    };
    let calls = 0;
    const mod = modules({
      "@/lib/prisma": { prisma: db },
      "@/lib/notifications": quiet,
      "@/lib/automation-jobs": {
        WaitForData,
        runAutomationJob: async () => {
          calls++;
          throw kind === "wait"
            ? new WaitForData("Falta lectura")
            : new Error("Falló");
        },
      },
    })("lib/automation.ts");
    await mod.runAutomationCycle();
    if (kind === "disabled") {
      assert.equal(calls, 0);
      return;
    }
    assert.equal(finalData.estado, kind === "wait" ? "PENDIENTE" : "ERROR");
    assert.equal(finalData.intentos, kind === "wait" ? 4 : 5);
  });
}

test("El cálculo automático espera tarifa y lectura y conserva sólo importes publicados", async () => {
  const drafts = [],
    notices = [],
    finalized = [];
  let issueCalls = 0,
    readings = [],
    tariff = null,
    expenses = [];
  const db = {
    unidad: {
      findMany: async ({ where }) => {
        assert.equal(where.tipoUnidad.not, "AREA_COMUN");
        return [{ id: "u" }];
      },
    },
    lecturaAgua: { findMany: async () => readings },
    expensa: { findMany: async () => expenses },
    configuracionFinanciera: { findFirst: async () => tariff },
    borradorExpensa: {
      upsert: async ({ create }) => drafts.push(create),
      updateMany: async ({ data }) => finalized.push(data),
    },
  };
  const mod = modules({
    "@/lib/prisma": { prisma: db },
    "@/lib/transaction": { serializable: async (fn) => fn(db) },
    "@/lib/notifications": {
      ...quiet,
      notifyUsers: async (...args) => notices.push(args),
    },
    "@/lib/expense-issuance": {
      issueExpenses: async () => {
        issueCalls++;
        expenses = [
          {
            id: "e",
            unidadId: "u",
            montoAgua: 11,
            montoMantenimiento: 22,
            cargoFijoAgua: 3,
            montoTotal: 36,
          },
        ];
        return { generadas: 1 };
      },
    },
  })("lib/automation-jobs.ts");
  await assert.rejects(
    mod.runAutomationJob("EXPENSAS", { mes: 9, anio: 2026 }, defaults, "month"),
    mod.WaitForData,
  );
  assert.equal(issueCalls, 0);
  assert.equal(drafts[0].estado, "FALTA_TARIFA");
  assert.equal(drafts[0].montoTotal, null);
  assert.equal(drafts[0].montoAgua, null);
  assert.equal(drafts[0].montoBase, 0);
  assert.equal(notices.length, 1);
  tariff = {
    tarifaConfirmada: true,
    fuenteTarifa: "Acta de administración",
    fechaAprobacion: new Date(),
  };
  await assert.rejects(
    mod.runAutomationJob("EXPENSAS", { mes: 9, anio: 2026 }, defaults, "month"),
    mod.WaitForData,
  );
  assert.equal(drafts[1].estado, "FALTA_LECTURA");
  readings = [{ unidadId: "u", consumoM3: 10 }];
  await mod.runAutomationJob(
    "EXPENSAS",
    { mes: 9, anio: 2026 },
    defaults,
    "month",
  );
  assert.equal(issueCalls, 1);
  assert.equal(drafts[2].estado, "PENDIENTE_CALCULO");
  assert.equal(drafts[2].montoTotal, null);
  assert.equal(finalized[0].montoTotal, 36);
  assert.equal(finalized[0].montoBase, 22);
  assert.equal(finalized[0].estado, "EMITIDA");
  await mod.runAutomationJob(
    "EXPENSAS",
    { mes: 9, anio: 2026 },
    defaults,
    "month",
  );
  assert.equal(issueCalls, 1);
  assert.equal(drafts[3].montoTotal, 36);
  assert.equal(drafts[3].estado, "EMITIDA");
});

test("La planificación no crea conciliaciones ni correo de avisos antiguos de pago", async () => {
  const jobs = [];
  const db = {
    configuracionAutomatizacion: {
      upsert: async () => ({ ...defaults, correoAutomatico: true }),
      update: async () => {},
    },
    tareaAutomatica: { upsert: async ({ create }) => jobs.push(create) },
    notificacion: {
      findMany: async ({ where }) => {
        assert.equal(where.tipo.not, "PAGO");
        return [];
      },
    },
  };
  const mod = modules({ "@/lib/prisma": { prisma: db } })("lib/automation.ts");
  await mod.planAutomations(new Date("2026-10-06T12:00:00Z"));
  assert.ok(jobs.some((job) => job.tipo === "EXPENSAS"));
  assert.ok(jobs.every((job) => job.tipo !== "CONCILIACION"));
});

test("La bandeja de automatizaciones oculta importes antiguos de borradores sin publicar", async () => {
  const findMany = async () => [];
  const route = actor("Admin", {
    configuracionAutomatizacion: { upsert: async () => defaults },
    tareaAutomatica: {
      findMany: async ({ where }) => {
        assert.equal(where.tipo.not, "CONCILIACION");
        return [];
      },
    },
    respaldo: { findMany },
    informeMensual: { findMany },
    eventoAuditoria: { findMany },
    borradorExpensa: {
      findMany: async () => [
        {
          id: "draft",
          estado: "LISTA",
          montoAgua: 5,
          montoBase: 100,
          montoTotal: 105,
        },
      ],
    },
  })("app/api/automatizaciones/route.ts");
  const response = await route.GET();
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.borradores[0].montoTotal, null);
  assert.equal(data.borradores[0].montoAgua, null);
  assert.equal(data.borradores[0].estado, "PENDIENTE_CALCULO");
  assert.equal(data.integraciones.banco, undefined);
});

test("Una conciliación antigua se omite sin acceso a datos financieros", async () => {
  const mod = modules()("lib/automation-jobs.ts");
  const result = await mod.runAutomationJob(
    "CONCILIACION",
    {},
    defaults,
    "legacy",
  );
  assert.equal(result.omitida, true);
});

test("Los avisos de expensas usan respaldo documental sin saldar ni validar pagos", async () => {
  const notices = [];
  const date = new Date();
  const base = { unidadId: "u", montoTotal: 123.45, fechaVencimiento: date };
  const db = {
    expensa: {
      findMany: async ({ include, where }) => {
        assert.equal(include.comprobantes, true);
        assert.equal(where, undefined);
        return [
          { ...base, id: "sin-documento", comprobantes: [] },
          { ...base, id: "archivado", comprobantes: [{ estado: "ARCHIVADO" }] },
          {
            ...base,
            id: "en-revision",
            comprobantes: [{ estado: "PENDIENTE_REVISION" }],
          },
          {
            ...base,
            id: "corregir",
            comprobantes: [{ estado: "REQUIERE_CORRECCION" }],
          },
        ];
      },
    },
    incidencia: { findMany: async () => [] },
  };
  const mod = modules({
    "@/lib/prisma": { prisma: db },
    "@/lib/notifications": {
      ...quiet,
      ownerIds: async () => ["resident"],
      notifyUsers: async (...args) => notices.push(args),
    },
  })("lib/automation-jobs.ts");
  await mod.runAutomationJob(
    "RECORDATORIOS",
    {},
    { ...defaults, avisosReservas: false },
    "day",
  );
  assert.equal(notices.length, 2);
  assert.ok(
    notices.every(
      (args) =>
        args[4].includes("Importe orientativo: Bs 123.45") &&
        args[4].includes("Fecha de atención"),
    ),
  );
  assert.ok(
    notices.every((args) => !/saldo|deuda|pago aceptado/i.test(args[4])),
  );
  assert.ok(notices[0][4].includes("comprobante entregado"));
  assert.equal(notices[1][3], "Comprobante por corregir");
});

test("Los correos antiguos de pago se omiten y el respaldo registrado detiene el aviso", async () => {
  let notice = {
    id: "n",
    tipo: "PAGO",
    clave: "pago-confirmado:e:resident",
    usuario: { activo: true },
  };
  const db = {
    notificacion: { findUnique: async () => notice },
    expensa: {
      findUnique: async () => ({ comprobantes: [{ estado: "ARCHIVADO" }] }),
    },
  };
  const mod = modules({ "@/lib/prisma": { prisma: db } })(
    "lib/automation-jobs.ts",
  );
  const smtpUser = process.env.SMTP_USER,
    smtpPass = process.env.SMTP_PASS;
  process.env.SMTP_USER = "test@local.test";
  process.env.SMTP_PASS = "test";
  try {
    assert.equal(
      (
        await mod.runAutomationJob(
          "CORREO",
          { id: "n" },
          { ...defaults, correoAutomatico: true },
          "mail",
        )
      ).omitida,
      true,
    );
    notice = {
      ...notice,
      tipo: "EXPENSA",
      clave: "recordatorio-expensa:e:antes:resident",
    };
    assert.equal(
      (
        await mod.runAutomationJob(
          "CORREO",
          { id: "n" },
          { ...defaults, correoAutomatico: true },
          "mail",
        )
      ).motivo,
      "El respaldo documental ya está registrado",
    );
  } finally {
    if (smtpUser === undefined) delete process.env.SMTP_USER;
    else process.env.SMTP_USER = smtpUser;
    if (smtpPass === undefined) delete process.env.SMTP_PASS;
    else process.env.SMTP_PASS = smtpPass;
  }
});

test("Los códigos QR respetan la franja horaria y una única entrada", () => {
  const { visitStatus } = load("lib/dates.ts"),
    visit = {
      estado: "PROGRAMADA",
      fechaVisita: "2026-09-06",
      horaDesde: "10:00",
      horaHasta: "12:00",
    };
  assert.equal(visitStatus(visit, new Date("2026-09-06T13:59Z")).valid, false);
  assert.equal(visitStatus(visit, new Date("2026-09-06T14:00Z")).valid, true);
  assert.equal(visitStatus(visit, new Date("2026-09-06T16:01Z")).valid, false);
  assert.equal(
    visitStatus({ ...visit, estado: "EN_CURSO" }, new Date("2026-09-06T15:00Z"))
      .valid,
    false,
  );
});

test("Las fotos de incidencias solo son visibles para participantes y administración", async () => {
  const db = {
    incidencia: {
      findUnique: async () => ({
        id: "item",
        usuarioId: "other",
        responsableId: "guard",
        foto: "private",
      }),
    },
  };
  assert.equal(
    (
      await actor(
        "Propietario",
        db,
      )("app/api/incidencias/[id]/route.ts").GET(request({}, "GET"), params)
    ).status,
    403,
  );
  assert.equal(
    (
      await actor(
        "Admin",
        db,
      )("app/api/incidencias/[id]/route.ts").GET(request({}, "GET"), params)
    ).status,
    200,
  );
});
test("Un propietario no puede reasignar ni resolver una incidencia", async () => {
  const db = {
    incidencia: {
      findUnique: async () => ({ usuarioId: "user", estado: "ABIERTA" }),
    },
  };
  for (const change of [{ responsableId: "other" }, { estado: "RESUELTA" }]) {
    assert.equal(
      (
        await actor(
          "Propietario",
          db,
        )("app/api/incidencias/[id]/route.ts").PATCH(
          request({ comentario: "Prueba", ...change }, "PATCH"),
          params,
        )
      ).status,
      403,
    );
  }
});
test("Las propuestas OCR no reescriben expensas emitidas ni lecturas menores", async () => {
  let billed = true,
    written = false;
  const db = {
    lecturaPropuesta: {
      findUnique: async () => ({
        estado: "PENDIENTE",
        unidadId: "u",
        mes: 9,
        anio: 2026,
        lectura: 5,
      }),
    },
    expensa: { findUnique: async () => (billed ? {} : null) },
    lecturaAgua: {
      findFirst: async () => null,
      findUnique: async () => ({ lecturaActual: 10 }),
      upsert: async () => {
        written = true;
      },
    },
  };
  const route = actor(
    "Admin",
    db,
  )("app/api/finanzas/lecturas/propuestas/[id]/route.ts");
  assert.equal(
    (await route.PATCH(request({ aprobar: true }, "PATCH"), params)).status,
    409,
  );
  billed = false;
  assert.equal(
    (await route.PATCH(request({ aprobar: true }, "PATCH"), params)).status,
    400,
  );
  assert.equal(written, false);
});
test("El cifrado permite recuperar el respaldo y detecta alteraciones", () => {
  const previous = process.env.BACKUP_ENCRYPTION_KEY;
  try {
    process.env.BACKUP_ENCRYPTION_KEY = "11".repeat(32);
    const { encryptBackup, decryptBackup } = load("lib/backups.ts");
    const content = {
      version: 1,
      createdAt: new Date().toISOString(),
      schema: "SELECT 1",
      tables: [],
    };
    const bytes = encryptBackup(content);
    assert.equal(JSON.stringify(decryptBackup(bytes)), JSON.stringify(content));
    const corrupted = Buffer.from(bytes);
    corrupted[corrupted.length - 1] ^= 1;
    assert.throws(() => decryptBackup(corrupted));
    process.env.BACKUP_ENCRYPTION_KEY = "22".repeat(32);
    assert.throws(() => decryptBackup(bytes));
  } finally {
    if (previous === undefined) delete process.env.BACKUP_ENCRYPTION_KEY;
    else process.env.BACKUP_ENCRYPTION_KEY = previous;
  }
});
test("La bandeja filtra cuentas inactivas y asigna enlaces según el rol", async () => {
  const destinations = [];
  const db = {
    usuario: {
      findMany: async ({ where }) => {
        assert.equal(where.activo, true);
        return [
          { id: "a", rol: { nombre: "Admin" } },
          { id: "g", rol: { nombre: "Guardia" } },
          { id: "p", rol: { nombre: "Propietario" } },
        ];
      },
    },
    notificacion: {
      upsert: async ({ create }) => destinations.push(create.enlace),
    },
  };
  await load("lib/notifications.ts").notifyUsers(
    db,
    ["a", "g", "p", "inactive"],
    "k",
    "t",
    "c",
    "/dashboard/admin/operaciones",
  );
  assert.deepEqual(destinations, [
    "/dashboard/admin/operaciones",
    "/dashboard/guardia/operaciones",
    "/dashboard/propietario/incidencias",
  ]);
});

test("Los informes distinguen importes y documentos, y usan fechas bolivianas para actividad", async () => {
  let activityPeriod, reservationPeriod;
  const db = {
    expensa: {
      findMany: async () => [
        {
          unidad: { numeroNombre: "A1" },
          lecturaAgua: { consumoM3: 10 },
          montoAgua: 12,
          cargoFijoAgua: 3,
          montoMantenimiento: 30,
          montoTotal: 45,
          desglose: null,
          comprobantes: [
            { estado: "ARCHIVADO" },
            { estado: "PENDIENTE_REVISION" },
          ],
        },
      ],
    },
    pago: {
      findMany: async () => {
        throw new Error("Un reporte documental no debe consultar pagos");
      },
    },
    lecturaAgua: { findMany: async () => [{ unidadId: "u", consumoM3: 10 }] },
    gastoComun: {
      findMany: async () => [
        {
          categoria: "LIMPIEZA",
          descripcion: "Limpieza mensual",
          monto: 30,
          aprobado: true,
          referencia: "Recibo",
        },
      ],
    },
    unidad: { findMany: async () => [{ id: "u" }, { id: "v" }] },
    alquiler: { findMany: async () => [{ unidadId: "u" }] },
    reserva: {
      count: async ({ where }) => {
        reservationPeriod = where.fecha;
        return 0;
      },
    },
    tareaMantenimiento: {
      count: async ({ where }) => {
        activityPeriod = where.completadaEn;
        return 0;
      },
    },
    incidencia: { count: async () => 0 },
    informeMensual: { upsert: async ({ create }) => create },
  };
  const mod = modules({ "@/lib/prisma": { prisma: db } })(
    "lib/monthly-reports.ts",
  );
  const report = await mod.generateMonthlyReport(12, 2026);
  assert.equal(activityPeriod.gte.toISOString(), "2026-12-01T04:00:00.000Z");
  assert.equal(activityPeriod.lt.toISOString(), "2027-01-01T04:00:00.000Z");
  assert.equal(reservationPeriod.gte.toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(report.datos.version, 2);
  assert.equal(report.datos.totalCalculado, 45);
  assert.equal(report.datos.aguaVariable, 12);
  assert.equal(report.datos.cargosFijosAgua, 3);
  assert.equal(report.datos.gastosDistribuidos, 30);
  assert.equal(report.datos.comprobantes.recibidos, 2);
  assert.equal(report.datos.comprobantes.archivados, 1);
  assert.equal(report.datos.comprobantes.pendientesRevision, 1);
  assert.equal(report.datos.lecturasPendientes, 1);
  assert.equal(report.datos.unidadesConAlquilerEnMes, 1);
  assert.equal(report.datos.ingresos, undefined);
  assert.equal(report.datos.saldoPendiente, undefined);
});

test("El aviso de informe mensual abre reportes y describe expensas y respaldo documental", async () => {
  const notices = [];
  const mod = modules({
    "@/lib/monthly-reports": {
      generateMonthlyReport: async () => ({ id: "report" }),
    },
    "@/lib/notifications": {
      ...quiet,
      notifyUsers: async (...args) => notices.push(args),
    },
  })("lib/automation-jobs.ts");
  await mod.runAutomationJob(
    "INFORME",
    { mes: 9, anio: 2026 },
    defaults,
    "report",
  );
  assert.equal(notices[0][5], "/dashboard/admin/reportes");
  assert.ok(notices[0][4].includes("desglose de expensas"));
  assert.ok(notices[0][4].includes("comprobantes"));
  assert.ok(!/saldo|ingreso|deuda/i.test(notices[0][4]));
});

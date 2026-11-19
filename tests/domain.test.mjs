import test from "node:test";
import assert from "node:assert/strict";
import { actor, modules, request } from "./helpers.mjs";

test("Las rutas de pago no crean ni validan operaciones financieras", async () => {
  const route = actor("Admin")("app/api/finanzas/pagos/route.ts");
  assert.equal(
    (
      await route.POST(
        request({ expensaId: "e", monto: 340, metodoPago: "EFECTIVO" }),
      )
    ).status,
    410,
  );
  assert.equal(
    (await route.PUT(request({ id: "p", validado: true }, "PUT"))).status,
    410,
  );
});
test("El cálculo monetario suma pagos en centavos y detecta vencimientos", () => {
  const { expenseBalance } = modules()("lib/finanzas.ts");
  assert.equal(
    expenseBalance({
      montoTotal: 0.3,
      fechaVencimiento: "2020-01-01",
      pagos: [
        { monto: 0.1, validado: true },
        { monto: 0.2, validado: true },
      ],
    }).estado,
    "PAGADA",
  );
  assert.equal(
    expenseBalance({
      montoTotal: 340,
      fechaVencimiento: "2020-01-01",
      pagos: [],
    }).estado,
    "VENCIDA",
  );
});

test("El reporte antiguo de pagos dirige al historial documental", async () => {
  const response = await actor("Admin")("app/api/finanzas/pagos/route.ts").POST(
    request({ expensaId: "e", monto: 340, metodoPago: "EFECTIVO" }),
  );
  assert.equal(response.status, 410);
  assert.equal(
    (await response.json()).comprobantesUrl,
    "/api/finanzas/comprobantes",
  );
});
test("Generar expensas de nuevo conserva las emitidas", async () => {
  const db = {
    configuracionFinanciera: { findFirst: async () => null },
    unidad: { findMany: async () => [{ id: "u" }] },
    lecturaAgua: {
      findMany: async () => [{ id: "l", unidadId: "u", consumoM3: 10 }],
    },
    expensa: {
      findMany: async () => [{ unidadId: "u" }],
      create: async () => {
        throw new Error("No se debe volver a emitir");
      },
    },
  };
  const response = await actor(
    "Admin",
    db,
  )("app/api/finanzas/expensas/generar/route.ts").POST(
    request({ mes: 9, anio: 2026 }),
  );
  assert.equal(response.status, 200);
  assert.equal((await response.json()).generadas, 0);
});

test("Las lecturas inválidas rechazan todo el lote antes de escribir", async () => {
  const response = await actor("Admin")(
    "app/api/finanzas/lecturas/route.ts",
  ).POST(
    request([
      {
        unidadId: "u1",
        mes: 9,
        anio: 2026,
        lecturaAnterior: 0,
        lecturaActual: 10,
      },
      {
        unidadId: "u2",
        mes: 9,
        anio: 2026,
        lecturaAnterior: 20,
        lecturaActual: 10,
      },
    ]),
  );
  assert.equal(response.status, 400);
});

test("Reservas: horarios invertidos y fechas inexistentes son inválidos", () => {
  const schema = modules()("types/reserva.ts").ReservaSchema;
  const data = {
    areaComunId: "a",
    unidadId: "u",
    fecha: "2099-01-01",
    horaInicio: "12:00",
    horaFin: "10:00",
  };
  assert.equal(schema.safeParse(data).success, false);
  assert.equal(
    schema.safeParse({ ...data, fecha: "2099-02-30", horaFin: "13:00" })
      .success,
    false,
  );
});

test("Reservas: se rechazan áreas inactivas, fuera de horario y superposiciones", async () => {
  const { validateReservation } = modules()("lib/reservas.ts");
  const data = {
    areaComunId: "a",
    unidadId: "u",
    fecha: "2099-01-01",
    horaInicio: "10:00",
    horaFin: "12:00",
    estado: "PENDIENTE",
  };
  const area = { activa: false, horaInicio: "08:00", horaFin: "22:00" };
  let reservations = [];
  const db = {
    areaComun: { findUnique: async () => area },
    reserva: { findMany: async () => reservations },
  };
  await assert.rejects(validateReservation(db, data), { status: 400 });
  area.activa = true;
  area.horaInicio = "11:00";
  await assert.rejects(validateReservation(db, data), { status: 400 });
  area.horaInicio = "08:00";
  reservations = [{ horaInicio: "8:00", horaFin: "11:00" }];
  await assert.rejects(validateReservation(db, data), { status: 409 });
  reservations = [
    { horaInicio: "8:00", horaFin: "10:00" },
    { horaInicio: "12:00", horaFin: "13:00" },
  ];
  await validateReservation(db, data);
});

test("Actualizar una reserva tampoco permite conflictos", async () => {
  let wrote = false;
  const load = actor("Admin", {
    reserva: {
      findUnique: async () => ({
        id: "r",
        areaComunId: "a",
        unidadId: "u",
        fecha: new Date("2099-01-01Z"),
        horaInicio: "10:00",
        horaFin: "12:00",
        estado: "PENDIENTE",
      }),
      findMany: async () => [{ horaInicio: "11:00", horaFin: "13:00" }],
      update: async () => {
        wrote = true;
      },
    },
    areaComun: {
      findUnique: async () => ({
        activa: true,
        horaInicio: "08:00",
        horaFin: "22:00",
      }),
    },
  });
  const response = await load("app/api/reservas/[id]/route.ts").PATCH(
    request({ estado: "APROBADA" }, "PATCH"),
    { params: Promise.resolve({ id: "r" }) },
  );
  assert.equal(response.status, 409);
  assert.equal(wrote, false);
});

test("Las transacciones serializables reintentan conflictos concurrentes", async () => {
  let attempts = 0;
  const load = modules({
    "@/lib/prisma": {
      prisma: {
        $transaction: async (fn, options) => {
          assert.equal(options.isolationLevel, "Serializable");
          if (++attempts < 3) throw { code: "P2034" };
          return fn({});
        },
      },
    },
  });
  assert.equal(
    await load("lib/transaction.ts").serializable(async () => 42),
    42,
  );
  assert.equal(attempts, 3);
});

test("Fechas y QR usan el día boliviano sin adelantar ni atrasar la visita", () => {
  const { todayInBolivia, dateKey, storedDate, calendarDate, visitStatus } =
    modules()("lib/dates.ts");
  assert.equal(todayInBolivia(new Date("2026-09-05T02:00Z")), "2026-09-04");
  assert.equal(dateKey(storedDate("2026-09-05")), "2026-09-05");
  assert.equal(calendarDate("2026-09-05T00:00:00.000Z").getDate(), 5);
  const visit = {
    fechaVisita: "2026-09-05T00:00:00.000Z",
    estado: "PROGRAMADA",
  };
  assert.equal(visitStatus(visit, new Date("2026-09-05T12:00Z")).valid, true);
  assert.equal(visitStatus(visit, new Date("2026-09-05T02:00Z")).valid, false);
  assert.equal(visitStatus(visit, new Date("2026-09-06T04:00Z")).valid, false);
  assert.equal(
    visitStatus(
      { ...visit, estado: "CANCELADA" },
      new Date("2026-09-05T12:00Z"),
    ).valid,
    false,
  );
});

test("QR: no se aceptan firmas falsificadas ni se consulta una visita sin autorización", async () => {
  const previous = process.env.AUTH_SECRET;
  process.env.AUTH_SECRET = "synthetic-qr-test-secret";
  try {
    const load = modules();
    const { visitToken, verifyVisitToken } = load("lib/qr.ts");
    const token = visitToken({ id: "v1", fechaVisita: "2026-09-05" });
    assert.equal(verifyVisitToken("v1", token), true);
    assert.equal(verifyVisitToken("v2", token), false);
    assert.equal(
      verifyVisitToken("v1", token.replace("09-05", "09-06")),
      false,
    );
    const response = await load("app/api/acceso/validar/route.ts").GET(
      request({}, "GET", "http://localhost/api/acceso/validar?v=v1&t=falso"),
    );
    assert.equal(response.status, 400);
  } finally {
    if (previous === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = previous;
  }
});

test("El servidor rechaza ingresos futuros y salidas sin entrada previa", async () => {
  const load = actor("Guardia", {
    visitante: {
      findUnique: async () => ({
        id: "v",
        fechaVisita: new Date("2099-01-01Z"),
        estado: "PROGRAMADA",
      }),
    },
  });
  const route = load("app/api/visitantes/[id]/route.ts");
  for (const estado of ["EN_CURSO", "FINALIZADA"]) {
    const response = await route.PATCH(request({ estado }, "PATCH"), {
      params: Promise.resolve({ id: "v" }),
    });
    assert.equal(response.status, 409);
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { modules } from "./helpers.mjs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

function renderReport(query, role = "inquilino") {
  const element = (tag) => function TestElement(props) {
    const htmlProps = { ...props };
    delete htmlProps.variant;
    delete htmlProps.size;
    return React.createElement(tag, htmlProps);
  };
  const load = modules({
    "@tanstack/react-query": { useQuery: () => query },
    "@/components/ui/button": { Button: element("button") },
    "@/components/ui/input": { Input: element("input") },
    "@/components/ui/label": { Label: element("label") },
    "@/components/ui/card": {
      Card: element("div"),
      CardContent: element("div"),
    },
    "@/components/ui/badge": { Badge: element("span") },
    "./rental-report-view": modules()(
      "components/inquilinos/rental-report-view.ts",
    ),
  });
  const { ReportesAlquileres } = load(
    "components/inquilinos/ReportesAlquileres.tsx",
  );
  return renderToStaticMarkup(
    React.createElement(ReportesAlquileres, { role }),
  );
}

const emptyReport = {
  fechaCorte: "2026-10-14",
  resumen: {
    totalAlquileres: 0,
    vigentes: 0,
    programados: 0,
    finalizados: 0,
    unidades: 0,
    copropietarios: 0,
  },
  alquileres: [],
  opciones: { unidades: [], copropietarios: [] },
};

test("La duración de alquiler sin fecha final permanece desconocida y no muestra días negativos", () => {
  const { rentalDurationLabel, rentalElapsedLabel } = modules()(
    "components/inquilinos/rental-report-view.ts",
  );
  assert.equal(rentalDurationLabel(null), "Sin fecha de fin");
  assert.equal(rentalDurationLabel(1), "1 día");
  assert.equal(rentalDurationLabel(366), "366 días");
  assert.equal(rentalDurationLabel(-5), "Sin fecha de fin");
  assert.equal(rentalDurationLabel(Number.NaN), "Sin fecha de fin");
  assert.equal(rentalElapsedLabel(-12), "0 días transcurridos");
  assert.equal(rentalElapsedLabel(1), "1 día transcurrido");
});

test("Los filtros de consulta y exportación preservan fechas e identificadores y codifican la búsqueda", () => {
  const { rentalReportQuery, emptyRentalFilters } = modules()(
    "components/inquilinos/rental-report-view.ts",
  );
  assert.equal(rentalReportQuery(emptyRentalFilters), "");
  const query = new URLSearchParams(
    rentalReportQuery({
      ...emptyRentalFilters,
      busqueda: "  Pérez & A-101  ",
      estado: "VIGENTE",
      unidadId: "u/1",
      copropietarioId: "owner",
      fechaDesde: "2026-01-01",
      fechaHasta: "2026-12-31",
    }),
  );
  assert.equal(query.get("busqueda"), "Pérez & A-101");
  assert.equal(query.get("unidadId"), "u/1");
  assert.equal(query.get("copropietarioId"), "owner");
  assert.equal(query.get("estado"), "VIGENTE");
  assert.equal(query.get("fechaDesde"), "2026-01-01");
  assert.equal(query.get("fechaHasta"), "2026-12-31");
});

test("Las fechas del contrato se muestran como calendario, sin desplazamiento de zona horaria", () => {
  const { rentalDateLabel } = modules()(
    "components/inquilinos/rental-report-view.ts",
  );
  assert.equal(rentalDateLabel("2026-10-14T00:00:00.000Z"), "14/10/2026");
  assert.equal(rentalDateLabel(null), "Sin fecha de fin");
});

test("La pantalla distingue carga, error y consulta vacía con estados accesibles", () => {
  const loading = renderReport({ isPending: true });
  assert.match(loading, /role="status"[^>]*>Cargando reporte de alquileres/);
  assert.doesNotMatch(loading, /No hay alquileres para esta consulta/);
  const error = renderReport({
    error: new Error("No se pudo cargar"),
    refetch: async () => {},
  });
  assert.match(error, /role="alert"/);
  assert.match(error, /Reintentar/);
  assert.doesNotMatch(error, /No hay alquileres para esta consulta/);
  const empty = renderReport({ data: emptyReport });
  assert.match(empty, /No hay alquileres para esta consulta/);
  const pdfButton = [...empty.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)]
    .find(([button]) => button.includes("Descargar PDF"))?.[0];
  assert.ok(pdfButton, "La consulta vacía puede guardarse como reporte");
  assert.doesNotMatch(pdfButton, /disabled=/);
  const refreshing = renderReport({ data: emptyReport, isFetching: true });
  const refreshingPdf = [...refreshing.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)]
    .find(([button]) => button.includes("Descargar PDF"))?.[0];
  assert.match(refreshingPdf, /disabled=/, "La exportación espera a que termine la consulta");
});

test("El reporte del inquilino ofrece fechas y duración en móvil y tabla, sin acciones de edición", () => {
  const rental = {
    id: "test-rental",
    unidadId: "test-unit",
    unidad: { id: "test-unit", numeroNombre: "Unidad de prueba" },
    inquilino: { id: "test-tenant", nombres: "Persona", apellidos: "Prueba" },
    copropietarios: [
      { id: "test-owner", nombres: "Dueño", apellidos: "Prueba" },
    ],
    fechaInicio: "2026-11-01",
    fechaFin: null,
    estado: "PROGRAMADO",
    duracionDias: null,
    duracionTranscurridaDias: 0,
    cantidadHabitantes: 1,
    responsableExpensas: "INQUILINO",
    acuerdoExpensas: null,
  };
  const html = renderReport({
    data: {
      ...emptyReport,
      alquileres: [rental],
      resumen: {
        ...emptyReport.resumen,
        totalAlquileres: 1,
        programados: 1,
        unidades: 1,
        copropietarios: 1,
      },
    },
  });
  assert.match(html, /<article/);
  assert.match(html, /<table/);
  assert.match(html, /01\/11\/2026/);
  assert.match(html, /Sin fecha de fin/);
  assert.match(html, /0 días transcurridos/);
  assert.match(html, /Dueño Prueba/);
  assert.doesNotMatch(html, /Editar \/ registrar salida/);
});

test("Una cuenta sin alquiler vigente sólo puede ver la página de historial en su portal", () => {
  function renderGate(pathname, hasCurrentRental = false) {
    const load = modules({
      "next/navigation": { usePathname: () => pathname },
      "next/link": ({ children, href }) =>
        React.createElement("a", { href }, children),
      "@/components/ui/button": {
        Button: ({ children }) => React.createElement("span", null, children),
      },
    });
    const { InquilinoAccessGate } = load(
      "components/inquilinos/InquilinoAccessGate.tsx",
    );
    return renderToStaticMarkup(
      React.createElement(
        InquilinoAccessGate,
        { hasCurrentRental },
        "Contenido autorizado",
      ),
    );
  }
  assert.equal(
    renderGate("/dashboard/inquilino/reportes-alquileres"),
    "Contenido autorizado",
  );
  for (const pathname of [
    "/dashboard/inquilino",
    "/dashboard/inquilino/finanzas",
    "/dashboard/inquilino/reservas",
    "/dashboard/inquilino/reportes-alquileres-extra",
  ]) {
    const html = renderGate(pathname);
    assert.match(html, /Sin alquiler vigente/);
    assert.doesNotMatch(html, /Contenido autorizado/);
  }
  assert.equal(
    renderGate("/dashboard/inquilino/finanzas", true),
    "Contenido autorizado",
  );
});

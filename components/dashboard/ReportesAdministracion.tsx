"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardList,
  FileDown,
  Printer,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  REPORT_PERIODS,
  reportPeriodRange,
  type ReportPeriod,
} from "@/lib/report-period";
import { todayInBolivia } from "@/lib/dates";

const reports = [
  ["expensas", "Expensas, pagos y saldos"],
  ["pagos", "Pagos registrados"],
  ["lecturas", "Lecturas de agua"],
  ["gastos", "Gastos de servicios comunes"],
  ["comprobantes", "Comprobantes recibidos"],
  ["propietarios", "Historial de propietarios"],
  ["reservas", "Reservas de áreas comunes"],
  ["visitas", "Visitas y accesos"],
  ["incidencias", "Incidencias"],
  ["mantenimiento", "Mantenimiento programado"],
] as const;

type ReportKind = (typeof reports)[number][0];
type ReportData = {
  tipo: ReportKind;
  titulo: string;
  fechaDesde: string;
  fechaHasta: string;
  generadoEn: string;
  columnas: string[];
  filas: (string | number)[][];
  resumen: { nombre: string; valor: string | number }[];
  nota: string;
};

const selectClass =
  "flex min-h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring";

export function ReportesAdministracion() {
  const [tipo, setTipo] = useState<ReportKind>("expensas");
  const [periodo, setPeriodo] = useState<ReportPeriod>("MES");
  const [referencia, setReferencia] = useState(todayInBolivia());
  const [rango, setRango] = useState(() => reportPeriodRange("MES"));
  const [reporte, setReporte] = useState<ReportData | null>(null);
  const [busy, setBusy] = useState<"consulta" | "pdf" | "csv" | null>(null);
  const [error, setError] = useState("");

  function paramsForReport() {
    return new URLSearchParams({
      tipo,
      fechaDesde: rango.fechaDesde,
      fechaHasta: rango.fechaHasta,
    });
  }

  async function consultar() {
    setBusy("consulta");
    setError("");
    try {
      const response = await fetch(
        `/api/reportes/administracion?${paramsForReport()}`,
        { cache: "no-store" },
      );
      const body = await response.json();
      if (!response.ok)
        throw new Error(body?.error || "No se pudo generar el reporte.");
      setReporte(body as ReportData);
    } catch (cause) {
      setReporte(null);
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudo generar el reporte.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function descargar(formato: "pdf" | "csv") {
    setBusy(formato);
    setError("");
    try {
      const params = paramsForReport();
      params.set("formato", formato);
      const response = await fetch(`/api/reportes/administracion?${params}`, {
        cache: "no-store",
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || "No se pudo descargar el reporte.");
      }
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `habinexo-${tipo}-${rango.fechaDesde}-${rango.fechaHasta}.${formato}`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudo descargar el reporte.",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6 p-4 md:p-8">
      <header className="max-w-4xl">
        <p className="text-sm font-semibold text-primary">Administración</p>
        <h1 className="mt-1 text-3xl font-bold">Centro de reportes</h1>
        <p className="mt-2 text-muted-foreground">
          Consulta información del edificio por período y descarga el resultado
          en PDF o CSV. Los informes reflejan los datos registrados; no
          sustituyen la revisión administrativa.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <QuickLink
          href="/dashboard/admin/reportes-mensuales"
          icon={<ChartNoAxesCombined className="h-5 w-5" aria-hidden="true" />}
          title="Resumen mensual de expensas"
          detail="Consumo, gastos comunes y distribución por unidad."
        />
        <QuickLink
          href="/dashboard/admin/estado-cuenta"
          icon={<ClipboardList className="h-5 w-5" aria-hidden="true" />}
          title="Deudas y pagos"
          detail="Saldo actual, abonos, fechas y anulaciones."
        />
        <QuickLink
          href="/dashboard/admin/reportes-alquileres"
          icon={<CalendarDays className="h-5 w-5" aria-hidden="true" />}
          title="Alquileres y ocupación"
          detail="Copropietarios, inquilinos y fechas de contrato."
        />
        <QuickLink
          href="/dashboard/admin/reportes-actividad"
          icon={<RefreshCw className="h-5 w-5" aria-hidden="true" />}
          title="Actividad por período"
          detail="Visitas, reservas, incidencias y expensas emitidas."
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Generar otro reporte</CardTitle>
          <p className="text-sm text-muted-foreground">
            Elige qué información necesitas. Para cada consulta se prepara una
            vista previa que puedes imprimir o guardar.
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <form
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            onSubmit={(event) => {
              event.preventDefault();
              void consultar();
            }}
          >
            <div className="space-y-2">
              <label
                htmlFor="admin-report-kind"
                className="text-sm font-medium"
              >
                Tipo de reporte
              </label>
              <select
                id="admin-report-kind"
                className={selectClass}
                value={tipo}
                onChange={(event) => setTipo(event.target.value as ReportKind)}
              >
                {reports.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label
                htmlFor="admin-report-period"
                className="text-sm font-medium"
              >
                Período
              </label>
              <select
                id="admin-report-period"
                className={selectClass}
                value={periodo}
                onChange={(event) => {
                  const value = event.target.value as ReportPeriod;
                  setPeriodo(value);
                  if (value !== "PERSONALIZADO")
                    setRango(reportPeriodRange(value, referencia));
                }}
              >
                {Object.entries(REPORT_PERIODS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            {periodo !== "PERSONALIZADO" && (
              <div className="space-y-2">
                <label
                  htmlFor="admin-report-reference"
                  className="text-sm font-medium"
                >
                  Fecha de referencia
                </label>
                <Input
                  id="admin-report-reference"
                  type="date"
                  required
                  value={referencia}
                  onChange={(event) => {
                    setReferencia(event.target.value);
                    if (event.target.value)
                      setRango(reportPeriodRange(periodo, event.target.value));
                  }}
                />
              </div>
            )}
            <div className="flex gap-2">
              <div className="min-w-0 flex-1 space-y-2">
                <label
                  htmlFor="admin-report-from"
                  className="text-sm font-medium"
                >
                  Desde
                </label>
                <Input
                  id="admin-report-from"
                  type="date"
                  required
                  value={rango.fechaDesde}
                  onChange={(event) => {
                    setPeriodo("PERSONALIZADO");
                    setRango((current) => ({
                      ...current,
                      fechaDesde: event.target.value,
                    }));
                  }}
                />
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <label
                  htmlFor="admin-report-to"
                  className="text-sm font-medium"
                >
                  Hasta
                </label>
                <Input
                  id="admin-report-to"
                  type="date"
                  required
                  min={rango.fechaDesde}
                  value={rango.fechaHasta}
                  onChange={(event) => {
                    setPeriodo("PERSONALIZADO");
                    setRango((current) => ({
                      ...current,
                      fechaHasta: event.target.value,
                    }));
                  }}
                />
              </div>
            </div>
            <div className="flex items-end sm:col-span-2 xl:col-span-4">
              <Button disabled={busy !== null} type="submit">
                <RefreshCw
                  className={`h-4 w-4 ${busy === "consulta" ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                {busy === "consulta" ? "Consultando…" : "Generar reporte"}
              </Button>
            </div>
          </form>

          <p className="text-xs text-muted-foreground">
            El período se aplica a la fecha propia de cada registro: emisión,
            pago, carga, reserva, visita o fecha programada, según el reporte.
          </p>
          {error && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
            >
              {error}
            </p>
          )}
        </CardContent>
      </Card>

      {reporte && (
        <section className="space-y-4" aria-live="polite">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">{reporte.titulo}</h2>
              <p className="text-sm text-muted-foreground">
                Del {reporte.fechaDesde} al {reporte.fechaHasta}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 print:hidden">
              <Button
                variant="outline"
                disabled={busy !== null}
                onClick={() => void descargar("csv")}
              >
                <FileDown className="h-4 w-4" aria-hidden="true" />
                {busy === "csv" ? "Preparando…" : "CSV"}
              </Button>
              <Button
                variant="outline"
                disabled={busy !== null}
                onClick={() => void descargar("pdf")}
              >
                <FileDown className="h-4 w-4" aria-hidden="true" />
                {busy === "pdf" ? "Preparando…" : "PDF"}
              </Button>
              <Button variant="outline" onClick={() => window.print()}>
                <Printer className="h-4 w-4" aria-hidden="true" />
                Imprimir
              </Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {reporte.resumen.map((item) => (
              <Card key={item.nombre}>
                <CardContent className="pt-5">
                  <p className="text-sm text-muted-foreground">{item.nombre}</p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums">
                    {item.valor}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
          <Card>
            <CardContent className="space-y-4 p-0">
              <div className="max-h-[65vh] overflow-auto rounded-xl">
                <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                  <thead className="sticky top-0 z-[1] bg-muted text-foreground">
                    <tr>
                      {reporte.columnas.map((column) => (
                        <th
                          key={column}
                          className="border-b px-4 py-3 font-semibold"
                        >
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {reporte.filas.map((row, rowIndex) => (
                      <tr
                        key={`${rowIndex}-${String(row[0])}`}
                        className="odd:bg-background even:bg-muted/30"
                      >
                        {row.map((cell, cellIndex) => (
                          <td
                            key={`${rowIndex}-${cellIndex}`}
                            className="max-w-sm border-b px-4 py-3 align-top"
                          >
                            {cell === "" ? "—" : cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {reporte.filas.length === 0 && (
                <p className="px-4 text-sm text-muted-foreground">
                  No hay registros para ese período.
                </p>
              )}
              <p className="px-4 pb-4 text-xs text-muted-foreground">
                {reporte.nota}
              </p>
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}

function QuickLink({
  href,
  icon,
  title,
  detail,
}: {
  href: string;
  icon: ReactNode;
  title: string;
  detail: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-primary/[0.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring print:hidden"
    >
      <span className="mb-3 inline-flex rounded-lg bg-primary/10 p-2 text-primary">
        {icon}
      </span>
      <span className="block font-semibold group-hover:text-primary">
        {title}
      </span>
      <span className="mt-1 block text-sm text-muted-foreground">{detail}</span>
    </Link>
  );
}

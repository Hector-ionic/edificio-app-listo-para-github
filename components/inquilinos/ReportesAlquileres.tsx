"use client";

import { useId, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  FileDown,
  Search,
  RotateCcw,
  RefreshCw,
  House,
  Pencil,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ResponsableLabels } from "@/types/inquilino";
import { REPORT_PERIODS, reportPeriodRange, type ReportPeriod } from "@/lib/report-period";
import { todayInBolivia } from "@/lib/dates";
import {
  emptyRentalFilters,
  loadRentalReport,
  rentalDateLabel,
  rentalDurationLabel,
  rentalElapsedLabel,
  rentalReportQuery,
  rentalStatusLabels,
  type RentalReportFilters,
  type RentalReportItem,
} from "./rental-report-view";

const selectClass =
  "flex min-h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring";

export function ReportesAlquileres({
  role,
  title = "Reportes de alquileres",
  toolbar,
  onEdit,
  rowActions,
}: {
  role: "admin" | "propietario" | "inquilino";
  title?: string;
  toolbar?: ReactNode;
  onEdit?: (rental: RentalReportItem) => void;
  rowActions?: (rental: RentalReportItem) => ReactNode;
}) {
  const id = useId();
  const [draft, setDraft] = useState<RentalReportFilters>(emptyRentalFilters);
  const [filters, setFilters] =
    useState<RentalReportFilters>(emptyRentalFilters);
  const [filterError, setFilterError] = useState("");
  const [exportError, setExportError] = useState("");
  const [exporting, setExporting] = useState<"pdf" | "csv" | null>(null);
  const [period, setPeriod] = useState<ReportPeriod>("PERSONALIZADO");
  const [reference, setReference] = useState(todayInBolivia());
  const queryString = rentalReportQuery(filters);
  const query = useQuery({
    queryKey: ["reportes-alquileres", role, queryString],
    queryFn: ({ signal }) => loadRentalReport(queryString, signal),
  });
  const data = query.data;
  const setField = (name: keyof RentalReportFilters, value: string) =>
    setDraft((current) => ({ ...current, [name]: value }));

  async function download(format: "pdf" | "csv") {
    setExporting(format);
    setExportError("");
    try {
      const params = new URLSearchParams(queryString);
      params.set("formato", format);
      const response = await fetch(`/api/reportes/alquileres?${params}`, {
        cache: "no-store",
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || "No se pudo descargar el reporte");
      }
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `habinexo-alquileres-${data?.fechaCorte || "reporte"}.${format}`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setExportError(
        error instanceof Error
          ? error.message
          : "No se pudo descargar el reporte",
      );
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-primary">
            Departamentos y residentes
          </p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{title}</h1>
          <p className="mt-2 text-muted-foreground">
            {role === "admin"
              ? "Consulta los copropietarios, inquilinos y períodos de alquiler del edificio."
              : role === "propietario"
                ? "Consulta los inquilinos y el historial de alquileres de tus departamentos."
                : "Consulta tus períodos de alquiler, las fechas y los copropietarios de tu departamento."}
          </p>
        </div>
        {toolbar}
      </div>
      <form
        className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (
            draft.fechaDesde &&
            draft.fechaHasta &&
            draft.fechaDesde > draft.fechaHasta
          ) {
            setFilterError(
              "La fecha hasta debe ser igual o posterior a la fecha desde.",
            );
            return;
          }
          setFilterError("");
          setExportError("");
          setFilters({ ...draft });
        }}
        aria-label="Filtrar reporte de alquileres"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor={`${id}-period`}>Tipo de reporte</Label><select id={`${id}-period`} className={selectClass} value={period} onChange={e => {
            const value = e.target.value as ReportPeriod; setPeriod(value);
            if (value !== "PERSONALIZADO") setDraft(current => ({ ...current, ...reportPeriodRange(value, reference) }));
          }}>{Object.entries(REPORT_PERIODS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></div>
          {period !== "PERSONALIZADO" && <div className="space-y-2"><Label htmlFor={`${id}-reference`}>Fecha del día, semana, mes o año</Label><Input id={`${id}-reference`} type="date" required value={reference} onChange={e => {
            setReference(e.target.value); if (e.target.value) setDraft(current => ({ ...current, ...reportPeriodRange(period, e.target.value) }));
          }} /></div>}
        </div>
        <p className="text-xs text-muted-foreground">La semana va de lunes a domingo. El mes y el año siguen el calendario. Consulta el rango seleccionado antes de descargarlo.</p>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <div className="space-y-2 sm:col-span-2 xl:col-span-1">
            <Label htmlFor={`${id}-search`}>Buscar</Label>
            <Input
              id={`${id}-search`}
              value={draft.busqueda}
              onChange={(e) => setField("busqueda", e.target.value)}
              placeholder="Departamento, inquilino o copropietario"
              maxLength={120}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-status`}>Estado del alquiler</Label>
            <select
              id={`${id}-status`}
              className={selectClass}
              value={draft.estado}
              onChange={(e) => setField("estado", e.target.value)}
            >
              <option value="">Todos los estados</option>
              {Object.entries(rentalStatusLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-unit`}>Departamento</Label>
            <select
              id={`${id}-unit`}
              className={selectClass}
              value={draft.unidadId}
              onChange={(e) => setField("unidadId", e.target.value)}
            >
              <option value="">
                {role === "admin"
                  ? "Todos los departamentos"
                  : "Todos mis departamentos"}
              </option>
              {data?.opciones.unidades.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.numeroNombre}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-owner`}>Copropietario</Label>
            <select
              id={`${id}-owner`}
              className={selectClass}
              value={draft.copropietarioId}
              onChange={(e) => setField("copropietarioId", e.target.value)}
            >
              <option value="">Todos los copropietarios</option>
              {data?.opciones.copropietarios.map((owner) => (
                <option key={owner.id} value={owner.id}>
                  {owner.apellidos}, {owner.nombres}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-from`}>Ocupación desde</Label>
            <Input
              id={`${id}-from`}
              type="date"
              value={draft.fechaDesde}
              onChange={(e) => { setPeriod("PERSONALIZADO"); setField("fechaDesde", e.target.value); }}
              aria-describedby={`${id}-range-help`}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-to`}>Ocupación hasta</Label>
            <Input
              id={`${id}-to`}
              type="date"
              value={draft.fechaHasta}
              onChange={(e) => { setPeriod("PERSONALIZADO"); setField("fechaHasta", e.target.value); }}
              aria-describedby={`${id}-range-help`}
            />
          </div>
        </div>
        <p id={`${id}-range-help`} className="text-xs text-muted-foreground">
          El rango incluye alquileres que coinciden con esos días. La fecha de
          fin es el primer día sin ocupación; la duración cuenta los días entre
          inicio y fin.
        </p>
        {filterError && (
          <p role="alert" className="text-sm text-destructive">
            {filterError}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            type="submit"
            disabled={query.isFetching || exporting !== null}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Consultar
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={exporting !== null}
            onClick={() => {
              setDraft(emptyRentalFilters);
              setPeriod("PERSONALIZADO");
              setFilters(emptyRentalFilters);
              setFilterError("");
              setExportError("");
            }}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Limpiar filtros
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={query.isFetching || exporting !== null}
            onClick={() => void query.refetch()}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Actualizar
          </Button>
        </div>
      </form>
      {query.isPending ? (
        <p role="status" className="rounded-xl border p-5">
          Cargando reporte de alquileres…
        </p>
      ) : query.error ? (
        <div
          role="alert"
          className="space-y-3 rounded-xl border border-destructive/30 p-5"
        >
          <p className="text-destructive">{query.error.message}</p>
          <Button variant="outline" onClick={() => void query.refetch()}>
            Reintentar
          </Button>
        </div>
      ) : (
        data && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p role="status" className="text-sm text-muted-foreground">
                {query.isFetching
                  ? "Actualizando…"
                  : `${data.resumen.totalAlquileres} alquileres en la consulta`}{" "}
                · Estado al {rentalDateLabel(data.fechaCorte)}
              </p>
              <div className="flex flex-wrap gap-2">
                {(["pdf", "csv"] as const).map((format) => (
                  <Button
                    key={format}
                    variant="outline"
                    disabled={
                      query.isFetching || exporting !== null
                    }
                    onClick={() => void download(format)}
                  >
                    <FileDown className="h-4 w-4" aria-hidden="true" />
                    {exporting === format
                      ? "Preparando…"
                      : `Descargar ${format.toUpperCase()}`}
                  </Button>
                ))}
              </div>
            </div>
            {exportError && (
              <p role="alert" className="text-sm text-destructive">
                {exportError}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-6">
              {(
                [
                  ["Alquileres", data.resumen.totalAlquileres],
                  ["Vigentes", data.resumen.vigentes],
                  ["Programados", data.resumen.programados],
                  ["Finalizados", data.resumen.finalizados],
                  ["Departamentos en resultado", data.resumen.unidades],
                  ["Copropietarios en resultado", data.resumen.copropietarios],
                ] as const
              ).map(([label, value]) => (
                <Card key={label}>
                  <CardContent className="p-4">
                    <p className="text-xs text-muted-foreground sm:text-sm">
                      {label}
                    </p>
                    <p className="mt-2 text-2xl font-semibold tabular-nums">
                      {value}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
            {!data.alquileres.length ? (
              <div className="rounded-2xl border bg-card p-8 text-center">
                <House
                  className="mx-auto h-9 w-9 text-muted-foreground"
                  aria-hidden="true"
                />
                <h2 className="mt-3 font-semibold">
                  No hay alquileres para esta consulta
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Prueba otro rango de fechas o limpia los filtros para
                  consultar el historial disponible.
                </p>
              </div>
            ) : (
              <div aria-busy={query.isFetching}>
                <div className="grid gap-4 md:hidden">
                  {data.alquileres.map((rental) => (
                    <article
                      key={rental.id}
                      className="space-y-4 rounded-2xl border bg-card p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-semibold">
                          {rental.unidad.numeroNombre}
                        </h2>
                        <RentalStatus rental={rental} />
                      </div>
                      <dl className="grid gap-3 text-sm">
                        {[
                          [
                            "Inquilino",
                            `${rental.inquilino.nombres} ${rental.inquilino.apellidos}`,
                          ],
                          ["Copropietarios", ownerNames(rental)],
                          [
                            "Fecha de inicio",
                            rentalDateLabel(rental.fechaInicio),
                          ],
                          ["Fecha de fin", rentalDateLabel(rental.fechaFin)],
                          [
                            "Duración total",
                            rentalDurationLabel(rental.duracionDias),
                          ],
                          [
                            "Tiempo transcurrido",
                            rentalElapsedLabel(rental.duracionTranscurridaDias),
                          ],
                          ["Habitantes", rental.cantidadHabitantes],
                          [
                            "Expensas según acuerdo",
                            ResponsableLabels[rental.responsableExpensas],
                          ],
                        ].map(([label, value]) => (
                          <div key={label}>
                            <dt className="text-xs text-muted-foreground">
                              {label}
                            </dt>
                            <dd className="mt-1 break-words">{value}</dd>
                          </div>
                        ))}
                      </dl>
                      {rental.acuerdoExpensas && (
                        <p className="break-words text-sm text-muted-foreground">
                          {rental.acuerdoExpensas}
                        </p>
                      )}
                      {onEdit && (
                        <EditRentalButton rental={rental} onEdit={onEdit} />
                      )}
                      {rowActions?.(rental)}
                    </article>
                  ))}
                </div>
                <div
                  className="hidden overflow-x-auto rounded-2xl border bg-card md:block"
                  tabIndex={0}
                  aria-label="Tabla de alquileres, desplazar horizontalmente si es necesario"
                >
                  <table className="w-full text-sm">
                    <caption className="sr-only">
                      Alquileres filtrados con copropietarios, inquilinos,
                      fechas y duración
                    </caption>
                    <thead>
                      <tr className="border-b bg-muted/40 text-left">
                        {[
                          "Departamento",
                          "Copropietarios",
                          "Inquilino",
                          "Inicio",
                          "Fin",
                          "Duración",
                          "Estado",
                          "Habitantes / expensas",
                          ...(onEdit ? ["Acciones"] : []),
                        ].map((label) => (
                          <th
                            key={label}
                            scope="col"
                            className="px-4 py-3 font-semibold"
                          >
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.alquileres.map((rental) => (
                        <tr key={rental.id} className="border-b last:border-0">
                          <th
                            scope="row"
                            className="px-4 py-4 text-left font-medium"
                          >
                            {rental.unidad.numeroNombre}
                          </th>
                          <td className="min-w-40 px-4 py-4">
                            {ownerNames(rental)}
                          </td>
                          <td className="min-w-40 px-4 py-4">
                            {rental.inquilino.apellidos},{" "}
                            {rental.inquilino.nombres}
                          </td>
                          <td className="whitespace-nowrap px-4 py-4">
                            {rentalDateLabel(rental.fechaInicio)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-4">
                            {rentalDateLabel(rental.fechaFin)}
                          </td>
                          <td className="px-4 py-4">
                            <p className="whitespace-nowrap">
                              {rentalDurationLabel(rental.duracionDias)}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {rentalElapsedLabel(
                                rental.duracionTranscurridaDias,
                              )}
                            </p>
                          </td>
                          <td className="px-4 py-4">
                            <RentalStatus rental={rental} />
                          </td>
                          <td className="min-w-44 px-4 py-4">
                            <p>{rental.cantidadHabitantes} habitantes</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {ResponsableLabels[rental.responsableExpensas]}
                            </p>
                            {rental.acuerdoExpensas && (
                              <p className="mt-2 max-w-xs break-words text-xs">
                                {rental.acuerdoExpensas}
                              </p>
                            )}
                          </td>
                          {onEdit && (
                            <td className="px-4 py-4">
                              <EditRentalButton
                                rental={rental}
                                onEdit={onEdit}
                              />
                                {rowActions?.(rental)}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}

function ownerNames(rental: RentalReportItem) {
  return (
    rental.copropietarios
      .map((owner) => `${owner.nombres} ${owner.apellidos}`)
      .join("; ") || "Sin copropietario registrado"
  );
}
function RentalStatus({ rental }: { rental: RentalReportItem }) {
  return (
    <Badge variant={rental.estado === "VIGENTE" ? "default" : "secondary"}>
      {rentalStatusLabels[rental.estado]}
    </Badge>
  );
}
function EditRentalButton({
  rental,
  onEdit,
}: {
  rental: RentalReportItem;
  onEdit: (rental: RentalReportItem) => void;
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => onEdit(rental)}
      aria-label={`Editar alquiler de ${rental.unidad.numeroNombre}`}
    >
      <Pencil className="h-4 w-4" aria-hidden="true" />
      Editar / registrar salida
    </Button>
  );
}

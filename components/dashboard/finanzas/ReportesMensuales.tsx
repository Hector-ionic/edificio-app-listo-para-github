"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { FileDown, Printer, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { currentPeriod } from "@/lib/automation-policy";
import { clientApi } from "@/lib/client-api";
import { useToast } from "@/hooks/use-toast";
import type { MonthlyReportData } from "@/lib/monthly-reports";

export function ReportesMensuales() {
  const [period, setPeriod] = useState(currentPeriod());
  const qc = useQueryClient(),
    { toast } = useToast();
  const query = useQuery({
    queryKey: ["reporte-mensual", period],
    queryFn: () =>
      clientApi<{ datos: MonthlyReportData }>(
        `/api/informes?mes=${period.mes}&anio=${period.anio}`,
      ),
  });
  const history = useQuery({
    queryKey: ["reportes-historial"],
    queryFn: () =>
      clientApi<{ id: string; mes: number; anio: number; updatedAt: string }[]>(
        "/api/informes",
      ),
  });
  const save = useMutation({
    mutationFn: () =>
      clientApi("/api/informes", {
        method: "POST",
        body: JSON.stringify(period),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["reportes-historial"] });
      void query.refetch();
      toast({ title: "Reporte guardado" });
    },
    onError: (e) =>
      toast({
        title: "No se pudo guardar el reporte",
        description: e.message,
        variant: "destructive",
      }),
  });
  const data = query.data?.datos;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 print:block">
        <div>
          <p className="text-sm font-semibold text-primary">
            Control de expensas
          </p>
          <h1 className="text-3xl font-bold">Reportes mensuales</h1>
          <p className="mt-2 text-muted-foreground">
            Elige el mes para revisar los gastos, el consumo y los comprobantes.
            Genera el PDF para descargar un reporte listo para compartir o
            imprimir.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          {!data || query.isFetching ? (
            <Button disabled>
              <FileDown className="h-4 w-4" />
              Generar PDF
            </Button>
          ) : (
            <Button asChild>
              <a
                href={`/api/informes?mes=${period.mes}&anio=${period.anio}&formato=pdf`}
                download={`habinexo-expensas-${period.anio}-${String(period.mes).padStart(2, "0")}.pdf`}
              >
                <FileDown className="h-4 w-4" />
                Generar PDF
              </a>
            </Button>
          )}
          <Button variant="outline" disabled={!data} asChild>
            <a
              href={`/api/informes?mes=${period.mes}&anio=${period.anio}&formato=csv`}
            >
              Descargar CSV
            </a>
          </Button>
          <Button
            variant="outline"
            disabled={!data}
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" />
            Imprimir
          </Button>
          <Button
            disabled={save.isPending || !data}
            onClick={() => save.mutate()}
          >
            <Save className="h-4 w-4" />
            Guardar reporte
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <label className="text-sm">
          Mes
          <Input
            className="w-24"
            type="number"
            min={1}
            max={12}
            value={period.mes}
            onChange={(e) =>
              setPeriod({ ...period, mes: Number(e.target.value) })
            }
          />
        </label>
        <label className="text-sm">
          Año
          <Input
            className="w-28"
            type="number"
            min={2020}
            max={2100}
            value={period.anio}
            onChange={(e) =>
              setPeriod({ ...period, anio: Number(e.target.value) })
            }
          />
        </label>
        <Button
          className="self-end print:hidden"
          variant="ghost"
          onClick={() => void query.refetch()}
        >
          Actualizar
        </Button>
      </div>
      {query.isPending ? (
        <p>Cargando reporte...</p>
      ) : query.error ? (
        <p role="alert" className="text-destructive">
          {query.error.message}
        </p>
      ) : (
        data && (
          <>
            <p className="rounded-xl border bg-primary/5 p-4 text-sm">
              {data.alcance}
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Importe orientativo", `Bs ${data.totalCalculado.toFixed(2)}`],
                [
                  "Gastos comunes distribuidos",
                  `Bs ${data.gastosDistribuidos.toFixed(2)}`,
                ],
                ["Agua por consumo", `Bs ${data.aguaVariable.toFixed(2)}`],
                ["Parte fija de agua", `Bs ${data.cargosFijosAgua.toFixed(2)}`],
              ].map(([title, value]) => (
                <Card className="border-t-4 border-t-primary" key={title}>
                  <CardContent className="pt-5">
                    <p className="text-sm text-muted-foreground">{title}</p>
                    <p className="mt-2 text-2xl font-semibold tabular-nums">
                      {value}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Consumo y actividad</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p>
                    Consumo registrado: <strong>{data.consumoM3} m³</strong>
                  </p>
                  <p>
                    Lecturas: {data.lecturasRegistradas} registradas y{" "}
                    {data.lecturasPendientes} pendientes.
                  </p>
                  <p>
                    Cálculos publicados: {data.expensas} de{" "}
                    {data.unidadesResidenciales} unidades residenciales.
                  </p>
                  <p>
                    Unidades con alquiler durante el mes:{" "}
                    {data.unidadesConAlquilerEnMes}.
                  </p>
                  <p>
                    Reservas: {data.reservas} · Mantenimientos completados:{" "}
                    {data.mantenimientosCompletados} · Incidencias:{" "}
                    {data.incidencias}.
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Registro de comprobantes</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p>
                    Recibidos: <strong>{data.comprobantes.recibidos}</strong>
                  </p>
                  <p>
                    Archivados: {data.comprobantes.archivados} · Pendientes de
                    revisión: {data.comprobantes.pendientesRevision}.
                  </p>
                  <p>
                    Requieren corrección:{" "}
                    {data.comprobantes.requierenCorreccion}.
                  </p>
                  <p>
                    Unidades publicadas sin documento:{" "}
                    {data.comprobantes.unidadesSinDocumento}.
                  </p>
                  <Link
                    className="inline-block font-medium text-primary underline print:hidden"
                    href="/dashboard/admin/finanzas?tab=comprobantes"
                  >
                    Revisar documentos
                  </Link>
                </CardContent>
              </Card>
            </div>
            <Card>
              <CardHeader>
                <CardTitle>Servicios del mes</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Aprobados: Bs {data.gastosAprobados.toFixed(2)} · Pendientes:
                  Bs {data.gastosPendientes.toFixed(2)}. La cuota común fija se
                  muestra en el total distribuido cuando no se usan gastos
                  mensuales.
                </p>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left">
                        <th className="p-3">Servicio / detalle</th>
                        <th className="p-3">Respaldo</th>
                        <th className="p-3">Importe (Bs)</th>
                        <th className="p-3">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.gastos.map((g, i) => (
                        <tr key={i} className="border-b">
                          <td className="p-3">
                            <strong>{g.servicio}</strong>
                            <p>{g.descripcion}</p>
                          </td>
                          <td className="p-3">{g.referencia || "—"}</td>
                          <td className="p-3">{g.monto.toFixed(2)}</td>
                          <td className="p-3">
                            {g.aprobado ? "Aprobado" : "Pendiente"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!data.gastos.length && (
                    <p className="py-4 text-muted-foreground">
                      No hay gastos comunes registrados en este mes.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Desglose por unidad</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left">
                        <th className="p-3">Unidad</th>
                        <th className="p-3">Consumo (m³)</th>
                        <th className="p-3">Agua (Bs)</th>
                        <th className="p-3">Parte fija (Bs)</th>
                        <th className="p-3">Gastos comunes (Bs)</th>
                        <th className="p-3">Importe orientativo (Bs)</th>
                        <th className="p-3">Documentos</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.unidades.map((u) => (
                        <tr className="border-b" key={u.unidad}>
                          <td className="p-3 font-medium">
                            {u.unidad}
                            {!u.desgloseDisponible && (
                              <p className="text-xs text-muted-foreground">
                                Registro anterior sin desglose
                              </p>
                            )}
                          </td>
                          <td className="p-3">{u.consumoM3 ?? "—"}</td>
                          <td className="p-3">{u.aguaVariable.toFixed(2)}</td>
                          <td className="p-3">{u.cargoFijoAgua.toFixed(2)}</td>
                          <td className="p-3">{u.gastosComunes.toFixed(2)}</td>
                          <td className="p-3 font-semibold">
                            {u.importeOrientativo.toFixed(2)}
                          </td>
                          <td className="p-3">
                            {u.comprobantes} recibidos · {u.archivados}{" "}
                            archivados
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!data.unidades.length && (
                    <p className="py-4 text-muted-foreground">
                      El cálculo de este período todavía no se ha publicado.
                    </p>
                  )}
                </div>
                <p className="mt-4 text-xs text-muted-foreground">
                  Consultado:{" "}
                  {new Date(data.calculadoEn).toLocaleString("es-BO", {
                    timeZone: "America/La_Paz",
                  })}
                </p>
              </CardContent>
            </Card>
          </>
        )
      )}
      <Card className="print:hidden">
        <CardHeader>
          <CardTitle>Reportes guardados</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {history.data?.map((r) => (
              <Button
                key={r.id}
                variant="outline"
                onClick={() => setPeriod({ mes: r.mes, anio: r.anio })}
              >
                {String(r.mes).padStart(2, "0")}/{r.anio}
              </Button>
            ))}
          </div>
          {!history.data?.length && (
            <p className="text-sm text-muted-foreground">
              Todavía no se guardaron reportes.
            </p>
          )}
          {history.error && (
            <p role="alert" className="text-destructive">
              {history.error.message}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

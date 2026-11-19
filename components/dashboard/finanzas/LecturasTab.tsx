"use client";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import type { LecturaAgua } from "@/types/finanzas";

const months = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];
export function LecturasTab() {
  const { toast } = useToast();
  const [mes, setMes] = useState(new Date().getMonth() + 1),
    [anio, setAnio] = useState(new Date().getFullYear());
  const [lecturas, setLecturas] = useState<LecturaAgua[]>([]),
    [loading, setLoading] = useState(false),
    [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        "/api/finanzas/lecturas?mes=" + mes + "&anio=" + anio,
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "No se pudieron cargar las lecturas");
      setLecturas(data);
      setDirty(false);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "No se pudieron cargar las lecturas",
      );
      setLecturas([]);
    } finally {
      setLoading(false);
    }
  }, [mes, anio]);
  useEffect(() => {
    void load();
  }, [load]);
  const saved =
    lecturas.length > 0 &&
    !dirty &&
    !lecturas.some((reading) => reading.esBorrador);
  const completed = lecturas.filter(
    (reading) => !reading.esBorrador,
  ).length;
  const firstReadings = lecturas.filter(
    (reading) => reading.faltaLecturaAnterior,
  ).length;
  const invalid = lecturas.some(
    (reading) => reading.lecturaActual < reading.lecturaAnterior,
  );
  function change(
    index: number,
    key: "lecturaActual" | "lecturaAnterior",
    value: string,
  ) {
    setLecturas((current) =>
      current.map((reading, item) =>
        item === index
          ? {
              ...reading,
              [key]: Number(value),
              consumoM3:
                Math.round(
                  ((key === "lecturaActual"
                    ? Number(value)
                    : reading.lecturaActual) -
                    (key === "lecturaAnterior"
                      ? Number(value)
                      : reading.lecturaAnterior)) *
                    1000,
                ) / 1000,
            }
          : reading,
      ),
    );
    setDirty(true);
  }
  async function submit(publish: boolean) {
    setSaving(true);
    try {
      const response = await fetch(
        publish ? "/api/finanzas/expensas/generar" : "/api/finanzas/lecturas",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            publish
              ? { mes, anio }
              : lecturas.map(
                  ({
                    unidadId,
                    mes,
                    anio,
                    lecturaAnterior,
                    lecturaActual,
                  }) => ({
                    unidadId,
                    mes,
                    anio,
                    lecturaAnterior,
                    lecturaActual,
                  }),
                ),
          ),
        },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.details?.[0]?.message || data.error || "No se pudo guardar",
        );
      toast({
        title: publish ? "Cálculo publicado" : "Lecturas guardadas",
        description: publish
          ? data.message
          : "El consumo se obtuvo de la diferencia entre ambas lecturas.",
      });
      if (!publish) await load();
    } catch (error) {
      toast({
        title: "Revisa el registro",
        description:
          error instanceof Error ? error.message : "No se pudo guardar",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="mt-6 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-end gap-4">
        <label className="text-sm font-medium">
          Período de lectura
          <select
            className="mt-1 block h-10 rounded-md border bg-background px-3"
            value={mes}
            onChange={(event) => setMes(Number(event.target.value))}
          >
            {months.map((month, index) => (
              <option key={month} value={index + 1}>
                {month}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">Año
          <Input className="mt-1 w-28" type="number" min={2020} max={2100} value={anio} onChange={(event) => setAnio(Number(event.target.value))} />
        </label>
        </div>
        <Badge variant={saved ? "default" : "secondary"}>
          {loading ? "Cargando…" : `${completed} de ${lecturas.length} guardadas`}
        </Badge>
      </div>
      <Card className="rounded-2xl border-t-4 border-t-sky-600 shadow-sm">
        <CardHeader>
          <CardTitle>Lecturas de agua por departamento</CardTitle>
          <CardDescription>Escribe el número que muestra cada medidor. El consumo se calcula automáticamente.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p>Cargando medidores...</p>
          ) : error ? (
            <div role="alert" className="space-y-3">
              <p className="text-destructive">{error}</p>
              <Button variant="outline" onClick={load}>
                Reintentar
              </Button>
            </div>
          ) : lecturas.length === 0 ? (
            <p className="text-muted-foreground">
              No hay unidades residenciales registradas.
            </p>
          ) : (
            <>
            <p className="mb-4 rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
              Ingresa la lectura actual acumulada, en m³. El número del medidor solo sirve para identificarlo.
              {firstReadings > 0 && ` ${firstReadings} ${firstReadings === 1 ? "departamento requiere" : "departamentos requieren"} confirmar su lectura anterior.`}
            </p>
            <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Unidad / departamento</TableHead>
                  <TableHead>Medidor</TableHead>
                  <TableHead>Lectura anterior</TableHead>
                  <TableHead>Lectura actual (m³)</TableHead>
                  <TableHead>Consumo (m³)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lecturas.map((reading, index) => (
                  <TableRow key={reading.unidadId}>
                    <TableCell className="font-semibold">
                      {reading.unidad.numeroNombre}
                    </TableCell>
                    <TableCell>
                      {reading.unidad.medidorAgua || (
                        <span className="text-amber-700 dark:text-amber-400">
                          Sin identificar en la unidad
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {reading.faltaLecturaAnterior ? (
                        <div>
                          <Input
                            className="w-36"
                            aria-label={
                              "Lectura anterior inicial de " +
                              reading.unidad.numeroNombre
                            }
                            type="number"
                            min={0}
                            step="0.001"
                            value={reading.lecturaAnterior}
                            onChange={(event) =>
                              change(
                                index,
                                "lecturaAnterior",
                                event.target.value,
                              )
                            }
                          />
                          <span className="mt-1 block text-xs text-amber-700 dark:text-amber-400">
                            Primer registro: verifica el valor previo
                          </span>
                        </div>
                      ) : (
                        reading.lecturaAnterior.toLocaleString("es-BO", {
                          maximumFractionDigits: 3,
                        })
                      )}
                    </TableCell>
                    <TableCell>
                      <Input
                        className="w-36"
                        aria-label={
                          "Lectura actual de " + reading.unidad.numeroNombre
                        }
                        type="number"
                        min={reading.lecturaAnterior}
                        step="0.001"
                        value={reading.lecturaActual}
                        aria-invalid={
                          reading.lecturaActual < reading.lecturaAnterior
                        }
                        onChange={(event) =>
                          change(index, "lecturaActual", event.target.value)
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          reading.consumoM3 < 0 ? "destructive" : "outline"
                        }
                      >
                        {reading.consumoM3.toLocaleString("es-BO", {
                          maximumFractionDigits: 3,
                        })}{" "}
                        m³
                      </Badge>
                      {reading.consumoM3 < 0 && (
                        <p className="mt-1 text-xs text-destructive">
                          La lectura actual es menor a la anterior.
                        </p>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
            </>
          )}
        </CardContent>
      </Card>
      <div className="flex flex-wrap gap-3">
        <Button
          variant="outline"
          disabled={loading || saving || !lecturas.length || invalid}
          onClick={() => void submit(false)}
        >
          {saving ? "Guardando…" : "Guardar lecturas"}
        </Button>
        <Button
          className="bg-teal-700 hover:bg-teal-800"
          disabled={loading || saving || !saved || invalid}
          onClick={() => void submit(true)}
        >
          Publicar cálculo y avisar a residentes
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        El sistema informa el importe. Los residentes realizan el pago fuera del
        sistema, con administración.
      </p>
    </div>
  );
}

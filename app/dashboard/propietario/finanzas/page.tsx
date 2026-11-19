"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Expensa } from "@/types/finanzas";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Droplet, FileText } from "lucide-react";
import { Area, AreaChart, XAxis, Tooltip, ResponsiveContainer } from "recharts";
import { EnviarLectura } from "@/components/dashboard/finanzas/EnviarLectura";

const stateLabel = (value: string) =>
  ({
    PENDIENTE_REVISION: "Pendiente de revisión",
    ARCHIVADO: "Archivado",
    REQUIERE_CORRECCION: "Requiere corrección",
  })[value] || value;
const responsibilityLabel = (value: string) =>
  ({
    PROPIETARIO: "propietario",
    INQUILINO: "inquilino",
    COMPARTIDO: "propietario e inquilino, según el acuerdo registrado",
  })[value] || value;
export default function PropietarioFinanzasPage() {
  const { toast } = useToast();
  const [uploading, setUploading] = useState<string | null>(null),
    [unit, setUnit] = useState("");
  const {
    data: expenses = [],
    isPending,
    error,
    refetch,
  } = useQuery<Expensa[]>({
    queryKey: ["mis-expensas"],
    queryFn: async () => {
      const response = await fetch("/api/finanzas/expensas");
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "No se pudieron cargar tus expensas");
      return data;
    },
  });
  async function upload(
    event: React.FormEvent<HTMLFormElement>,
    expenseId: string,
  ) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form);
    const file = body.get("archivo");
    if (
      !file ||
      typeof file === "string" ||
      !file.size ||
      file.size > 4 * 1024 * 1024
    ) {
      toast({
        title: "Revisa el archivo",
        description: "Selecciona un comprobante de hasta 4 MB.",
        variant: "destructive",
      });
      return;
    }
    body.set("expensaId", expenseId);
    setUploading(expenseId);
    try {
      const response = await fetch("/api/finanzas/comprobantes", {
        method: "POST",
        body,
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.details?.[0]?.message ||
            data.error ||
            "No se pudo adjuntar el documento",
        );
      toast({
        title: "Comprobante adjuntado",
        description:
          "Administración revisará el documento para conservarlo en tu historial.",
      });
      form.reset();
      await refetch();
    } catch (error) {
      toast({
        title: "Revisa el comprobante",
        description:
          error instanceof Error ? error.message : "No se pudo adjuntar",
        variant: "destructive",
      });
    } finally {
      setUploading(null);
    }
  }
  const visible = unit
    ? expenses.filter((expense) => expense.unidad.numeroNombre === unit)
    : expenses;
  const monthly = new Map<
    string,
    { mes: string; consumo: number; order: number }
  >();
  for (const expense of visible) {
    const key = expense.anio + "-" + expense.mes;
    const item = monthly.get(key) ?? {
      mes: expense.mes + "/" + expense.anio,
      consumo: 0,
      order: expense.anio * 12 + expense.mes,
    };
    item.consumo += expense.lecturaAgua?.consumoM3 ?? 0;
    monthly.set(key, item);
  }
  const chart = [...monthly.values()]
    .sort((a, b) => a.order - b.order)
    .map((item) => ({
      ...item,
      consumo: Math.round(item.consumo * 1000) / 1000,
    }));
  const units = [
    ...new Set(expenses.map((expense) => expense.unidad.numeroNombre)),
  ];
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Mis expensas</h1>
        <p className="mt-2 text-muted-foreground">
          Consulta el cálculo mensual y conserva tus comprobantes.
        </p>
      </div>
      <div className="grid gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-5 text-sm text-teal-950 sm:grid-cols-3 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-100">
        <p>
          <strong>1. Consulta el importe.</strong>
          <span className="mt-1 block">
            Revisa tu consumo de agua y los gastos comunes del período.
          </span>
        </p>
        <p>
          <strong>2. Acude a administración.</strong>
          <span className="mt-1 block">
            El pago se realiza fuera del sistema, directamente con la
            administración del edificio.
          </span>
        </p>
        <p>
          <strong>3. Adjunta el comprobante.</strong>
          <span className="mt-1 block">
            Sube el documento recibido para conservarlo en el historial mensual.
          </span>
        </p>
      </div>
      <EnviarLectura />
      {isPending ? (
        <p>Cargando tus cálculos...</p>
      ) : error ? (
        <div role="alert">
          <p className="text-destructive">{error.message}</p>
          <Button variant="outline" onClick={() => void refetch()}>
            Reintentar
          </Button>
        </div>
      ) : (
        <>
          {units.length > 1 && (
            <label className="text-sm font-medium">
              Unidad
              <select
                className="ml-3 rounded-md border bg-background px-3 py-2"
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
              >
                <option value="">Todas mis unidades</option>
                {units.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {visible.length > 0 && (
            <Card
              id="consumo"
              className="rounded-2xl border-t-4 border-t-sky-600 shadow-sm"
            >
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Droplet className="size-5 text-sky-600" />
                  Consumo mensual de agua (m³)
                </CardTitle>
                <CardDescription>
                  {unit
                    ? "Historial de la unidad " + unit
                    : "Suma mensual de las unidades visibles"}
                  . Se obtiene restando la lectura anterior de la actual.
                </CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={chart}
                    margin={{ top: 10, right: 20, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="consumo-expensas"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#0284c7"
                          stopOpacity={0.5}
                        />
                        <stop
                          offset="95%"
                          stopColor="#0284c7"
                          stopOpacity={0.05}
                        />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="mes" />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="consumo"
                      name="Consumo (m³)"
                      stroke="#0284c7"
                      fill="url(#consumo-expensas)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}
          <h2 id="comprobantes" className="text-2xl font-semibold">
            Cálculos mensuales e historial de comprobantes
          </h2>
          <div className="grid gap-5 lg:grid-cols-2">
            {visible.map((expense) => (
              <Card
                key={expense.id}
                className="rounded-2xl border-t-4 border-t-teal-600 shadow-sm"
              >
                <CardHeader>
                  <CardTitle>
                    Unidad {expense.unidad.numeroNombre} · {expense.mes}/
                    {expense.anio}
                  </CardTitle>
                  <CardDescription>
                    Medidor interno:{" "}
                    {expense.unidad.medidorAgua || "Pendiente de identificar"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  {expense.unidad.alquileres?.[0] && (
                    <div className="rounded-lg border p-3 text-sm">
                      <p>
                        <strong>Alquiler vigente:</strong> responsable
                        registrado de las expensas:{" "}
                        {responsibilityLabel(
                          expense.unidad.alquileres[0].responsableExpensas,
                        )}
                        .
                      </p>
                      {expense.unidad.alquileres[0].acuerdoExpensas && (
                        <p className="mt-1 text-muted-foreground">
                          Acuerdo:{" "}
                          {expense.unidad.alquileres[0].acuerdoExpensas}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground">
                        El cálculo corresponde a toda la unidad. Cualquier
                        distribución entre ocupantes se acuerda con
                        administración.
                      </p>
                    </div>
                  )}
                  <div className="rounded-xl bg-sky-50 p-3 text-sm dark:bg-sky-950/30">
                    <p>
                      Lectura anterior:{" "}
                      <strong>
                        {expense.lecturaAgua?.lecturaAnterior.toLocaleString(
                          "es-BO",
                          { maximumFractionDigits: 3 },
                        ) ?? "—"}{" "}
                        m³
                      </strong>
                    </p>
                    <p>
                      Lectura actual:{" "}
                      <strong>
                        {expense.lecturaAgua?.lecturaActual.toLocaleString(
                          "es-BO",
                          { maximumFractionDigits: 3 },
                        ) ?? "—"}{" "}
                        m³
                      </strong>
                    </p>
                    <p>
                      Consumo del mes:{" "}
                      <strong>
                        {expense.lecturaAgua?.consumoM3.toLocaleString(
                          "es-BO",
                          { maximumFractionDigits: 3 },
                        ) ?? "—"}{" "}
                        m³
                      </strong>
                    </p>
                  </div>
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between gap-3">
                      <dt>
                        Agua por consumo
                        {expense.tarifaAguaM3 !== null
                          ? " · Bs " + expense.tarifaAguaM3.toFixed(2) + "/m³"
                          : ""}
                      </dt>
                      <dd>Bs {expense.montoAgua.toFixed(2)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt>Parte fija de agua</dt>
                      <dd>Bs {expense.cargoFijoAgua.toFixed(2)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt>Gastos comunes</dt>
                      <dd>Bs {expense.montoMantenimiento.toFixed(2)}</dd>
                    </div>
                    <div className="flex justify-between gap-3 border-t pt-3 text-lg font-bold text-teal-800 dark:text-teal-300">
                      <dt>Importe orientativo</dt>
                      <dd>Bs {expense.montoTotal.toFixed(2)}</dd>
                    </div>
                  </dl>
                  {!!expense.desglose?.conceptos?.length && (
                    <details className="rounded-lg border p-3 text-sm">
                      <summary className="cursor-pointer font-medium">
                        Detalle de los gastos comunes
                      </summary>
                      <ul className="mt-3 space-y-2">
                        {expense.desglose.conceptos.map((concept, index) => (
                          <li
                            key={index}
                            className="flex justify-between gap-3"
                          >
                            <span>{concept.descripcion}</span>
                            <strong>Bs {concept.montoUnidad.toFixed(2)}</strong>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  <div className="border-t pt-4">
                    <h3 className="mb-3 flex items-center gap-2 font-semibold">
                      <FileText className="size-4 text-amber-600" />
                      Documentos del período
                    </h3>
                    {expense.comprobantes.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Todavía no se adjuntó un comprobante.
                      </p>
                    ) : (
                      <ul className="space-y-3">
                        {expense.comprobantes.map((receipt) => (
                          <li
                            key={receipt.id}
                            className="rounded-lg border p-3 text-sm"
                          >
                            <a
                              className="break-all font-medium text-primary underline underline-offset-4"
                              href={
                                "/api/finanzas/comprobantes/" +
                                receipt.id +
                                "/archivo"
                              }
                            >
                              {receipt.archivoNombre}
                            </a>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <Badge
                                variant={
                                  receipt.estado === "REQUIERE_CORRECCION"
                                    ? "destructive"
                                    : "secondary"
                                }
                              >
                                {stateLabel(receipt.estado)}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                {new Date(receipt.createdAt).toLocaleDateString(
                                  "es-BO",
                                )}
                              </span>
                            </div>
                            {receipt.notaRevision && (
                              <p className="mt-2">{receipt.notaRevision}</p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <form
                    className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-900 dark:bg-amber-950/20"
                    onSubmit={(event) => void upload(event, expense.id)}
                  >
                    <h3 className="font-semibold">
                      Adjuntar comprobante de administración
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      PDF, PNG, JPEG o WebP de hasta 4 MB. El documento se
                      guarda para el historial.
                    </p>
                    <label className="block text-sm font-medium">
                      Archivo
                      <Input
                        className="mt-1"
                        type="file"
                        name="archivo"
                        accept="application/pdf,image/png,image/jpeg,image/webp"
                        required
                        disabled={uploading !== null}
                      />
                    </label>
                    <label className="block text-sm font-medium">
                      Referencia del comprobante (opcional)
                      <Input
                        className="mt-1"
                        name="referencia"
                        maxLength={200}
                        placeholder="Número o referencia escrita en el documento"
                      />
                    </label>
                    <label className="block text-sm font-medium">
                      Observación (opcional)
                      <Input
                        className="mt-1"
                        name="observacion"
                        maxLength={1000}
                      />
                    </label>
                    <Button type="submit" disabled={uploading !== null}>
                      {uploading === expense.id
                        ? "Adjuntando..."
                        : "Guardar comprobante en el historial"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            ))}
          </div>
          {visible.length === 0 && (
            <p className="text-muted-foreground">
              No hay cálculos mensuales disponibles para tus unidades.
            </p>
          )}
        </>
      )}
    </div>
  );
}

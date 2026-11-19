"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { clientApi } from "@/lib/client-api";
import { currentPeriod } from "@/lib/automation-policy";
import { todayInBolivia } from "@/lib/dates";
import { CATEGORIAS_GASTO, type GastoComunRow } from "@/types/gastos-comunes";
import { money } from "@/lib/finanzas";

type Data = {
  gastos: GastoComunRow[];
  publicado: boolean;
  unidades: { id: string; numeroNombre: string; coeficienteExpensas: number }[];
};
const meses = [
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
const empty = () => ({
  categoria: "ENERGIA_COMUN" as keyof typeof CATEGORIAS_GASTO,
  descripcion: "",
  monto: "",
  fecha: todayInBolivia(),
  referencia: "",
  aprobado: false,
});
export function GastosComunesTab() {
  const [period, setPeriod] = useState(currentPeriod());
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const qc = useQueryClient(),
    { toast } = useToast();
  const query = useQuery({
    queryKey: ["gastos-comunes", period],
    queryFn: () =>
      clientApi<Data>(
        `/api/finanzas/gastos?mes=${period.mes}&anio=${period.anio}`,
      ),
  });
  const action = useMutation({
    mutationFn: ({
      url = "/api/finanzas/gastos",
      method,
      body,
    }: {
      url?: string;
      method: string;
      body: unknown;
    }) => clientApi(url, { method, body: JSON.stringify(body) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["gastos-comunes"] });
      setEditing(null);
      setForm(empty());
      toast({ title: "Datos guardados" });
    },
    onError: (e) =>
      toast({
        title: "No se pudo guardar",
        description: e.message,
        variant: "destructive",
      }),
  });
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    action.mutate({
      method: editing ? "PUT" : "POST",
      body: {
        ...period,
        ...form,
        monto: Number(form.monto),
        ...(editing ? { id: editing } : {}),
      },
    });
  };
  const data = query.data;
  const total = money(
    data?.gastos
      .filter((g) => g.aprobado)
      .reduce((sum, g) => sum + g.monto, 0) ?? 0,
  );
  const weight =
    data?.unidades.reduce((sum, u) => sum + u.coeficienteExpensas, 0) ?? 0;
  return (
    <div className="mt-6 space-y-5">
      <Card className="border-t-4 border-t-amber-500">
        <CardHeader>
          <CardTitle>Servicios y gastos comunes del mes</CardTitle>
          <p className="text-sm text-muted-foreground">
            Registra los importes respaldados por facturas, recibos o acuerdos.
            Sólo los gastos aprobados se incluyen en el reparto mensual.
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm">
              Mes
              <select
                className="mt-1 block h-10 rounded-md border bg-background px-3"
                value={period.mes}
                onChange={(e) => {
                  setPeriod({ ...period, mes: Number(e.target.value) });
                  setEditing(null);
                  setForm(empty());
                }}
              >
                {meses.map((mes, index) => (
                  <option key={mes} value={index + 1}>
                    {mes}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              Año
              <Input
                type="number"
                min={2020}
                max={2100}
                className="mt-1 w-28"
                value={period.anio}
                onChange={(e) => {
                  setPeriod({ ...period, anio: Number(e.target.value) });
                  setEditing(null);
                  setForm(empty());
                }}
              />
            </label>
            <p className="rounded-xl bg-amber-500/10 px-4 py-2 text-sm">
              Total aprobado: <strong>Bs {total.toFixed(2)}</strong>
            </p>
          </div>
          {query.isPending ? (
            <p>Cargando gastos...</p>
          ) : query.error ? (
            <p role="alert" className="text-destructive">
              {query.error.message}
            </p>
          ) : (
            <>
              {data?.publicado ? (
                <p className="rounded-lg border p-3 text-sm">
                  Este mes ya se publicó. Los gastos quedan guardados con sus
                  importes originales para conservar el historial.
                </p>
              ) : (
                <form
                  onSubmit={save}
                  className="grid gap-3 rounded-xl border bg-muted/20 p-4 md:grid-cols-2 lg:grid-cols-3"
                >
                  <label className="space-y-1 text-sm">
                    Servicio
                    <select
                      className="h-10 w-full rounded-md border bg-background px-3"
                      value={form.categoria}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          categoria: e.target
                            .value as keyof typeof CATEGORIAS_GASTO,
                        })
                      }
                    >
                      {Object.entries(CATEGORIAS_GASTO).map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-sm">
                    Detalle
                    <Input
                      required
                      minLength={3}
                      maxLength={500}
                      value={form.descripcion}
                      onChange={(e) =>
                        setForm({ ...form, descripcion: e.target.value })
                      }
                      placeholder="Ej.: servicio de limpieza de octubre"
                    />
                  </label>
                  <label className="space-y-1 text-sm">
                    Importe del edificio (Bs)
                    <Input
                      required
                      type="number"
                      min={0.01}
                      step="0.01"
                      value={form.monto}
                      onChange={(e) =>
                        setForm({ ...form, monto: e.target.value })
                      }
                    />
                  </label>
                  <label className="space-y-1 text-sm">
                    Fecha del respaldo
                    <Input
                      required
                      type="date"
                      value={form.fecha}
                      onChange={(e) =>
                        setForm({ ...form, fecha: e.target.value })
                      }
                    />
                  </label>
                  <label className="space-y-1 text-sm">
                    Factura, recibo o acuerdo
                    <Input
                      maxLength={200}
                      value={form.referencia}
                      onChange={(e) =>
                        setForm({ ...form, referencia: e.target.value })
                      }
                    />
                  </label>
                  <label className="flex items-center gap-2 self-end py-3 text-sm">
                    <input
                      type="checkbox"
                      checked={form.aprobado}
                      onChange={(e) =>
                        setForm({ ...form, aprobado: e.target.checked })
                      }
                    />
                    Aprobado para el reparto
                  </label>
                  <div className="flex gap-2">
                    <Button disabled={action.isPending}>
                      {editing ? "Guardar cambios" : "Registrar gasto"}
                    </Button>
                    {editing && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setEditing(null);
                          setForm(empty());
                        }}
                      >
                        Cancelar
                      </Button>
                    )}
                  </div>
                </form>
              )}
              <p className="text-sm text-muted-foreground">
                La factura general de agua se distribuye con los criterios de
                agua. Aquí registra únicamente el consumo común adicional para
                evitar cobrarlo dos veces. El alumbrado público se registra sólo
                si figura en un cargo que corresponde al edificio.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <caption className="sr-only">
                    Gastos comunes del período seleccionado
                  </caption>
                  <thead>
                    <tr className="border-b text-left">
                      <th className="p-3">Servicio y detalle</th>
                      <th className="p-3">Respaldo</th>
                      <th className="p-3">Importe (Bs)</th>
                      <th className="p-3">Reparto</th>
                      <th className="p-3">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data?.gastos.map((g) => (
                      <tr className="border-b" key={g.id}>
                        <td className="p-3">
                          <strong>{CATEGORIAS_GASTO[g.categoria]}</strong>
                          <p className="text-muted-foreground">
                            {g.descripcion}
                          </p>
                        </td>
                        <td className="p-3">
                          {g.referencia || "Sin referencia"}
                        </td>
                        <td className="p-3 tabular-nums">
                          {g.monto.toFixed(2)}
                        </td>
                        <td className="p-3">
                          {g.aprobado ? "Aprobado" : "Pendiente"}
                        </td>
                        <td className="p-3">
                          {!data.publicado && (
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={action.isPending}
                                onClick={() => {
                                  setEditing(g.id);
                                  setForm({
                                    categoria: g.categoria,
                                    descripcion: g.descripcion,
                                    monto: String(g.monto),
                                    fecha: g.fecha.slice(0, 10),
                                    referencia: g.referencia || "",
                                    aprobado: g.aprobado,
                                  });
                                }}
                              >
                                Editar
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={action.isPending}
                                onClick={() =>
                                  action.mutate({
                                    method: "DELETE",
                                    body: { id: g.id },
                                  })
                                }
                              >
                                Quitar
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!data?.gastos.length && (
                  <p className="py-5 text-muted-foreground">
                    Aún no hay gastos registrados en este mes.
                  </p>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
      <details className="rounded-2xl border bg-card">
        <summary className="cursor-pointer list-none px-5 py-4 font-semibold">
          Ajustes avanzados de reparto por departamento
        </summary>
        <Card className="rounded-t-none border-0 shadow-none">
          <CardHeader>
            <p className="text-sm text-muted-foreground">
              Normalmente no necesitas cambiar esto. Si administración aprobó un
              reparto diferente, ajusta aquí los coeficientes. Los cálculos ya
              publicados conservan su desglose.
            </p>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data?.unidades.map((u) => (
                <form
                  key={`${u.id}-${u.coeficienteExpensas}`}
                  className="space-y-2 rounded-xl border p-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const formData = new FormData(e.currentTarget);
                    action.mutate({
                      url: "/api/finanzas/coeficientes",
                      method: "PUT",
                      body: {
                        unidadId: u.id,
                        coeficienteExpensas: Number(
                          formData.get("coeficiente"),
                        ),
                      },
                    });
                  }}
                >
                  <p className="font-semibold">
                    {u.numeroNombre}
                    <span className="float-right text-sm text-muted-foreground">
                      {weight
                        ? ((u.coeficienteExpensas / weight) * 100).toFixed(2)
                        : "0.00"}
                      %
                    </span>
                  </p>
                  <label className="text-sm">
                    Coeficiente
                    <Input
                      name="coeficiente"
                      required
                      type="number"
                      min={0.000001}
                      max={1000000}
                      step="any"
                      defaultValue={u.coeficienteExpensas}
                    />
                  </label>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={action.isPending}
                  >
                    Guardar coeficiente
                  </Button>
                </form>
              ))}
            </div>
          </CardContent>
        </Card>
      </details>
    </div>
  );
}

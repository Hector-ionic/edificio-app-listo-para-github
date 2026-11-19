"use client";
import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { clientApi } from "@/lib/client-api";
import { parseBankCsv } from "@/lib/bank-csv";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
type Movement = {
  id: string;
  externoId: string;
  referencia: string;
  monto: number;
  fecha: string;
  estado: string;
  detalle: string | null;
};
export function ReconciliationPanel() {
  const { toast } = useToast(),
    qc = useQueryClient(),
    [origin, setOrigin] = useState(""),
    [csv, setCsv] = useState(""),
    [preview, setPreview] = useState<ReturnType<typeof parseBankCsv>>([]),
    [selection, setSelection] = useState<Record<string, string>>({});
  const query = useQuery({
    queryKey: ["conciliacion"],
    queryFn: () =>
      clientApi<{
        movimientos: Movement[];
        pagosPendientes: {
          id: string;
          monto: number;
          comprobanteRef: string | null;
          expensa: { unidad: { numeroNombre: string } };
        }[];
      }>("/api/finanzas/conciliacion"),
  });
  const action = useMutation({
    mutationFn: ({ method, body }: { method: string; body: unknown }) =>
      clientApi<{ importados?: number; conciliados?: number }>(
        "/api/finanzas/conciliacion",
        { method, body: JSON.stringify(body) },
      ),
    onSuccess: (data) => {
      void qc.invalidateQueries({ queryKey: ["conciliacion"] });
      toast({
        title: "Procesado",
        description:
          data.importados !== undefined
            ? data.importados +
              " importados, " +
              data.conciliados +
              " conciliados."
            : undefined,
      });
    },
    onError: (e) =>
      toast({
        title: "No se pudo conciliar",
        description: e.message,
        variant: "destructive",
      }),
  });
  const inspect = () => {
    try {
      setPreview(parseBankCsv(csv));
    } catch (e) {
      setPreview([]);
      toast({
        title: "Revisa el archivo",
        description: e instanceof Error ? e.message : "CSV inválido",
        variant: "destructive",
      });
    }
  };
  return (
    <div className="space-y-6 mt-6">
      <Card>
        <CardHeader>
          <CardTitle>Conciliación bancaria</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Importa movimientos confirmados de tu banco. Se validarán los pagos
            pendientes que coincidan exactamente en referencia e importe. Los
            casos ambiguos requieren revisión.
          </p>
          <label className="block text-sm space-y-1">
            Banco o cuenta de origen
            <Input
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="Nombre que identifique la cuenta"
            />
          </label>
          <label className="block text-sm space-y-1">
            Extracto CSV
            <Input
              type="file"
              accept=".csv,text/csv"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) {
                  if (f.size > 1000000) {
                    toast({
                      title: "El archivo supera 1 MB",
                      variant: "destructive",
                    });
                    return;
                  }
                  setCsv(await f.text());
                  setPreview([]);
                }
              }}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            Columnas: externoId,referencia,monto,fecha,moneda. Fecha:
            AAAA-MM-DD. Moneda: BOB.
          </p>
          <textarea
            aria-label="Contenido del extracto CSV"
            className="w-full min-h-32 rounded-lg border bg-background p-3 font-mono text-xs"
            value={csv}
            onChange={(e) => {
              setCsv(e.target.value);
              setPreview([]);
            }}
            placeholder="externoId,referencia,monto,fecha,moneda"
          />
          <Button variant="outline" onClick={inspect}>
            Revisar movimientos
          </Button>
          {!!preview.length && (
            <div className="space-y-3">
              <p>{preview.length} movimientos listos para importar.</p>
              <div className="overflow-auto max-h-60">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th>Referencia</th>
                      <th>Importe</th>
                      <th>Fecha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.slice(0, 20).map((m) => (
                      <tr key={m.externoId}>
                        <td>{m.referencia}</td>
                        <td>Bs {m.monto.toFixed(2)}</td>
                        <td>{m.fecha}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Button
                disabled={action.isPending || origin.trim().length < 2}
                onClick={() =>
                  action.mutate(
                    {
                      method: "POST",
                      body: { origen: origin.trim(), movimientos: preview },
                    },
                    {
                      onSuccess: () => {
                        setPreview([]);
                        setCsv("");
                      },
                    },
                  )
                }
              >
                Importar y conciliar
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Movimientos registrados</CardTitle>
        </CardHeader>
        <CardContent>
          {query.error && (
            <p role="alert" className="text-destructive">
              {query.error.message}
            </p>
          )}
          <div className="space-y-3">
            {query.data?.movimientos.map((m) => (
              <article key={m.id} className="rounded-lg border p-4 space-y-2">
                <div className="flex flex-wrap justify-between gap-2">
                  <strong>
                    {m.referencia} · Bs {m.monto.toFixed(2)}
                  </strong>
                  <span className="text-sm">
                    {m.estado.replaceAll("_", " ")}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {m.fecha.slice(0, 10)} · {m.detalle}
                </p>
                {m.estado !== "CONCILIADO" && (
                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label="Pago correspondiente"
                      className="rounded-md border bg-background p-2 text-sm"
                      value={selection[m.id] ?? ""}
                      onChange={(e) =>
                        setSelection({ ...selection, [m.id]: e.target.value })
                      }
                    >
                      <option value="">
                        Buscar coincidencia automáticamente
                      </option>
                      {query.data?.pagosPendientes
                        .filter((p) => p.monto === m.monto)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.expensa.unidad.numeroNombre} · {p.comprobanteRef}
                          </option>
                        ))}
                    </select>
                    <Button
                      variant="outline"
                      disabled={action.isPending}
                      onClick={() =>
                        action.mutate({
                          method: "PATCH",
                          body: {
                            id: m.id,
                            ...(selection[m.id]
                              ? { pagoId: selection[m.id] }
                              : {}),
                          },
                        })
                      }
                    >
                      Conciliar
                    </Button>
                  </div>
                )}
              </article>
            ))}
          </div>
          {!query.isPending && !query.data?.movimientos.length && (
            <p className="text-muted-foreground">
              Aún no se importaron movimientos.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

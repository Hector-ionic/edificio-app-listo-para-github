"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

const empty = {
  tarifaAguaM3: 0,
  cargoFijoAgua: 0,
  montoExpensaBase: 0,
  tarifaConfirmada: false,
  fuenteTarifa: "",
  fechaAprobacion: "",
};
export function ConfiguracionTab() {
  const { toast } = useToast();
  const [config, setConfig] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    fetch("/api/finanzas/configuracion")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error || "No se pudo cargar la configuración");
        if (active)
          setConfig({
            ...empty,
            ...data,
            fuenteTarifa: data.fuenteTarifa ?? "",
            fechaAprobacion: data.fechaAprobacion?.slice(0, 10) ?? "",
          });
      })
      .catch((error) => {
        if (active) setError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/finanzas/configuracion", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tarifaAguaM3: Number(config.tarifaAguaM3),
          cargoFijoAgua: Number(config.cargoFijoAgua),
          montoExpensaBase: Number(config.montoExpensaBase),
          tarifaConfirmada: config.tarifaConfirmada,
          fuenteTarifa: config.fuenteTarifa,
          fechaAprobacion: config.fechaAprobacion,
        }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.details?.[0]?.message || data.error || "No se pudo guardar",
        );
      toast({
        title: "Criterios guardados",
        description:
          "Se aplicarán a los cálculos nuevos; el historial conserva los importes publicados.",
      });
    } catch (error) {
      toast({
        title: "Revisa los criterios",
        description:
          error instanceof Error ? error.message : "No se pudo guardar",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }
  return (
    <Card className="mt-6 max-w-3xl rounded-2xl border-t-4 border-t-teal-600 shadow-sm">
      <CardHeader>
        <CardTitle>Tarifas y criterios del cálculo</CardTitle>
        <CardDescription>
          El edificio recibe una factura general. Los medidores internos
          permiten distribuir el consumo de cada unidad.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p>Cargando criterios...</p>
        ) : error ? (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        ) : (
          <form className="space-y-5" onSubmit={save}>
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
              <p className="font-semibold">
                Importes internos aprobados por administración
              </p>
              <p className="mt-1">
                La tarifa por m³ y la parte fija deben provenir de la factura
                general y del criterio de distribución aprobado. El sistema no
                asigna una tarifa del proveedor a cada departamento.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium">
                Tarifa interna por consumo (Bs/m³)
                <Input
                  type="number"
                  min="0"
                  max="100000000"
                  step="0.01"
                  required
                  value={config.tarifaAguaM3}
                  onChange={(event) =>
                    setConfig({
                      ...config,
                      tarifaAguaM3: Number(event.target.value),
                    })
                  }
                />
                <span className="mt-1 block font-normal text-muted-foreground">
                  Se multiplica por el consumo del medidor interno.
                </span>
              </label>
              <label className="text-sm font-medium">
                Parte fija mensual de agua por unidad (Bs)
                <Input
                  type="number"
                  min="0"
                  max="100000000"
                  step="0.01"
                  required
                  value={config.cargoFijoAgua}
                  onChange={(event) =>
                    setConfig({
                      ...config,
                      cargoFijoAgua: Number(event.target.value),
                    })
                  }
                />
                <span className="mt-1 block font-normal text-muted-foreground">
                  Cuota ya distribuida por administración; no es el cargo fijo
                  completo de la factura general.
                </span>
              </label>
            </div>
            <label className="block text-sm font-medium">
              Cuota común fija por unidad (Bs/mes)
              <Input
                type="number"
                min="0"
                max="100000000"
                step="0.01"
                required
                value={config.montoExpensaBase}
                onChange={(event) =>
                  setConfig({
                    ...config,
                    montoExpensaBase: Number(event.target.value),
                  })
                }
              />
              <span className="mt-1 block font-normal text-muted-foreground">
                Solo se usa cuando el período no tiene gastos comunes aprobados.
                Si existen, se usa su prorrateo y esta cuota no se suma.
              </span>
            </label>
            <label className="block text-sm font-medium">
              Respaldo del criterio aprobado
              <Input
                required
                maxLength={300}
                placeholder="Referencia de factura, acta o aprobación de administración"
                value={config.fuenteTarifa}
                onChange={(event) =>
                  setConfig({ ...config, fuenteTarifa: event.target.value })
                }
              />
            </label>
            <label className="block text-sm font-medium">
              Fecha de aprobación
              <Input
                type="date"
                required
                value={config.fechaAprobacion}
                onChange={(event) =>
                  setConfig({ ...config, fechaAprobacion: event.target.value })
                }
              />
            </label>
            <label className="flex items-start gap-3 rounded-xl border p-4 text-sm">
              <input
                className="mt-1 size-4 accent-teal-600"
                type="checkbox"
                checked={config.tarifaConfirmada}
                onChange={(event) =>
                  setConfig({
                    ...config,
                    tarifaConfirmada: event.target.checked,
                  })
                }
              />
              <span>
                Confirmo que administración revisó y aprobó estos importes para
                el cálculo interno. Se requiere esta confirmación para publicar
                un período.
              </span>
            </label>
            <Button type="submit" disabled={saving}>
              {saving ? "Guardando..." : "Guardar criterios"}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

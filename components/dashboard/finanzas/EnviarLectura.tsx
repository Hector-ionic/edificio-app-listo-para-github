"use client";

import { useEffect, useState } from "react";
import { Droplets } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

type UnidadLectura = {
  id: string;
  numeroNombre: string;
  medidorAgua: string | null;
  enviada: boolean;
  lecturaEnviada: number | null;
  registrada: boolean;
  lecturaRegistrada: number | null;
};

export function EnviarLectura() {
  const { toast } = useToast();
  const [unidades, setUnidades] = useState<UnidadLectura[]>([]);
  const [unidadId, setUnidadId] = useState("");
  const [lectura, setLectura] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [periodo, setPeriodo] = useState({ mes: 0, anio: 0 });

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/finanzas/lecturas/mi-lectura");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo cargar el medidor");
      setUnidades(data.unidades);
      setPeriodo(data.periodo);
      setUnidadId((current: string) => current || data.unidades[0]?.id || "");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo cargar el medidor");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  const unidad = unidades.find((item) => item.id === unidadId);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(lectura);
    if (!unidadId || lectura.trim() === "" || !Number.isFinite(value) || value < 0) {
      toast({ title: "Revisa la lectura", description: "Escribe el número que aparece en el medidor.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/finanzas/lecturas/mi-lectura", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unidadId, lectura: value }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo enviar la lectura");
      toast({ title: "Lectura enviada", description: "Administración la revisará antes de incluirla en el cálculo mensual." });
      setLectura("");
      await load();
    } catch (cause) {
      toast({ title: "No se pudo enviar", description: cause instanceof Error ? cause.message : "Intenta nuevamente.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="rounded-2xl border-t-4 border-t-sky-600 shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Droplets className="size-5 text-sky-600" />Informar lectura del medidor</CardTitle>
        <CardDescription>Escribe el número que ves en el medidor. No necesitas calcular el consumo.</CardDescription>
      </CardHeader>
      <CardContent>
        {!loading && !error && unidades.length > 1 && (
          <label className="mb-4 block max-w-sm text-sm font-medium">Departamento
            <select className="mt-1 block h-10 w-full rounded-md border bg-background px-3" value={unidadId} onChange={(event) => { setUnidadId(event.target.value); setLectura(""); }}>
              {unidades.map((item) => <option key={item.id} value={item.id}>{item.numeroNombre}{item.enviada ? " · lectura enviada" : item.registrada ? " · ya registrada" : ""}</option>)}
            </select>
          </label>
        )}
        {loading ? <p className="text-sm text-muted-foreground">Cargando tu medidor…</p> : error ? (
          <div className="space-y-3" role="alert"><p className="text-sm text-destructive">{error}</p><Button type="button" variant="outline" onClick={() => void load()}>Reintentar</Button></div>
        ) : unidades.length === 0 ? (
          <p className="text-sm text-muted-foreground">No hay un medidor de agua registrado para tus unidades. Consulta con administración.</p>
        ) : unidad?.enviada ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
            <p className="font-semibold">Lectura enviada para revisión</p>
            <p className="mt-1">{unidad.numeroNombre}: {unidad.lecturaEnviada?.toLocaleString("es-BO")} m³. Administración confirmará el dato antes de calcular las expensas.</p>
          </div>
        ) : unidad?.registrada ? (
          <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-100">
            <p className="font-semibold">La lectura de este mes ya fue registrada</p>
            <p className="mt-1">{unidad.numeroNombre}: {unidad.lecturaRegistrada?.toLocaleString("es-BO")} m³. Si el dato necesita corregirse, comunícate con administración.</p>
          </div>
        ) : (
          <form className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,0.7fr)_auto] sm:items-end" onSubmit={submit}>
            <div className="text-sm"><p className="font-medium">Departamento</p><p className="mt-2">{unidad?.numeroNombre}</p></div>
            <label className="text-sm font-medium">Número que muestra el medidor
              <Input className="mt-1" aria-label="Lectura acumulada del medidor" type="number" inputMode="decimal" min="0" step="0.001" placeholder="Ej.: 125.4" value={lectura} onChange={(event) => setLectura(event.target.value)} required />
            </label>
            <Button type="submit" disabled={saving || !unidadId}>{saving ? "Enviando…" : "Enviar lectura"}</Button>
            <p className="text-xs text-muted-foreground sm:col-span-3">Medidor: {unidad?.medidorAgua || "identificación pendiente"}. La lectura queda pendiente de revisión; no registra pagos ni modifica el cálculo por sí sola.</p>
            <p className="text-xs text-muted-foreground sm:col-span-3">Período: {periodo.mes}/{periodo.anio}</p>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

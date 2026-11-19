"use client"
import { useEffect, useState, useCallback } from "react"
import { usePropietarios } from "@/hooks/usePropietarios"
import { useUnidades } from "@/hooks/useUnidades"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card } from "@/components/ui/card"
import { todayInBolivia } from "@/lib/dates"
import { REPORT_PERIODS, reportPeriodRange } from "@/lib/report-period"

type Entry = { id: string; propietarioId: string; unidadId: string; fechaDesde: string; fechaHasta: string | null; motivo: string | null; propietario: { nombres: string; apellidos: string; activo: boolean }; unidad: { numeroNombre: string } }
const displayDate = (value: string) => value.slice(0, 10).split("-").reverse().join("/")
export function HistorialPropiedad() {
  const { propietarios, refetch } = usePropietarios()
  const { unidades } = useUnidades()
  const [rows, setRows] = useState<Entry[]>([])
  const [unidadId, setUnidadId] = useState("")
  const [desde, setDesde] = useState("")
  const [hasta, setHasta] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [transfer, setTransfer] = useState(false)
  const [seller, setSeller] = useState("")
  const [buyer, setBuyer] = useState("")
  const [fecha, setFecha] = useState(todayInBolivia())
  const [motivo, setMotivo] = useState("")
  const load = useCallback(async (unit: string, from: string, to: string) => {
    setLoading(true); setError("")
    try {
      const query = new URLSearchParams(); if (unit) query.set("unidadId", unit); if (from) query.set("fechaDesde", from); if (to) query.set("fechaHasta", to)
      const response = await fetch(`/api/propiedades?${query}`, { cache: "no-store" }); const data = await response.json()
      if (!response.ok) throw new Error(data.error || "No se pudo consultar el historial")
      setRows(data)
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo consultar el historial") } finally { setLoading(false) }
  }, [])
  useEffect(() => { void load("", "", "") }, [load]) // La consulta inicial no depende de los filtros que se editan después.
  return <div className="space-y-6 p-4 md:p-8">
    <div><h1 className="text-2xl font-bold">Historial de propiedad</h1><p className="text-muted-foreground">Consulta las adquisiciones y transferencias de cada unidad. Una venta conserva los propietarios anteriores y los alquileres existentes.</p></div>
    <Card className="p-5 space-y-4"><div className="grid gap-4 md:grid-cols-4">
      <div><Label htmlFor="hist-unit">Departamento o unidad</Label><Select id="hist-unit" value={unidadId} onChange={e => { setUnidadId(e.target.value); setSeller("") }}><option value="">Todas las unidades</option>{unidades.map(u => <option key={u.id} value={u.id}>{u.numeroNombre}</option>)}</Select></div>
      <div><Label htmlFor="hist-period">Período</Label><Select id="hist-period" defaultValue="PERSONALIZADO" onChange={e => { if (e.target.value !== "PERSONALIZADO") { const range = reportPeriodRange(e.target.value as Exclude<keyof typeof REPORT_PERIODS, "PERSONALIZADO">, fecha); setDesde(range.fechaDesde); setHasta(range.fechaHasta) } }}>{Object.entries(REPORT_PERIODS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</Select></div>
      <div><Label htmlFor="hist-from">Desde</Label><Input id="hist-from" type="date" value={desde} onChange={e => setDesde(e.target.value)} /></div>
      <div><Label htmlFor="hist-to">Hasta</Label><Input id="hist-to" type="date" value={hasta} onChange={e => setHasta(e.target.value)} /></div>
    </div><div className="flex flex-wrap gap-3"><Button disabled={loading} onClick={() => void load(unidadId, desde, hasta)}>{loading ? "Consultando…" : "Consultar historial"}</Button><Button variant="outline" onClick={() => setTransfer(!transfer)}>Registrar compra o venta</Button></div></Card>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {transfer && <Card className="p-5"><h2 className="text-lg font-semibold mb-3">Transferencia de propiedad</h2><p className="text-sm text-muted-foreground mb-4">Selecciona la unidad arriba. Registra primero al comprador en Propietarios si aún no tiene una cuenta. La fecha cierra el período del vendedor e inicia el del comprador.</p><form className="grid gap-4 md:grid-cols-2" onSubmit={async e => {
      e.preventDefault(); setLoading(true); setError("")
      try { const response = await fetch(`/api/unidades/${unidadId}/propiedad`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ vendedorId: seller, compradorId: buyer, fecha, motivo }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "No se pudo registrar la transferencia"); setTransfer(false); await refetch(); await load(unidadId, desde, hasta) }
      catch (e) { setError(e instanceof Error ? e.message : "No se pudo registrar la transferencia") } finally { setLoading(false) }
    }}>
      <div><Label htmlFor="hist-seller">Propietario que vende</Label><Select id="hist-seller" required value={seller} onChange={e => setSeller(e.target.value)}><option value="">Selecciona al vendedor</option>{propietarios.filter(p => p.activo && p.unidades.some(u => u.unidadId === unidadId)).map(p => <option key={p.id} value={p.id}>{p.nombres} {p.apellidos}</option>)}</Select></div>
      <div><Label htmlFor="hist-buyer">Nuevo propietario</Label><Select id="hist-buyer" required value={buyer} onChange={e => setBuyer(e.target.value)}><option value="">Selecciona al comprador</option>{propietarios.filter(p => p.activo && p.id !== seller).map(p => <option key={p.id} value={p.id}>{p.nombres} {p.apellidos}</option>)}</Select></div>
      <div><Label htmlFor="hist-date">Fecha de transferencia / referencia del período</Label><Input id="hist-date" type="date" required max={todayInBolivia()} value={fecha} onChange={e => setFecha(e.target.value)} /></div>
      <div><Label htmlFor="hist-reason">Motivo o referencia del registro</Label><Textarea id="hist-reason" required minLength={3} maxLength={500} value={motivo} onChange={e => setMotivo(e.target.value)} /></div>
      <Button disabled={loading || !unidadId}>Guardar transferencia</Button>
    </form></Card>}
    <div className="grid gap-3">{rows.map(row => <Card key={row.id} className="p-4"><div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold">{row.unidad.numeroNombre} · {row.propietario.nombres} {row.propietario.apellidos}</h2><span className="text-sm text-primary">{row.fechaHasta ? "Período cerrado" : "Propiedad vigente"}</span></div><p className="text-sm mt-2">Desde {displayDate(row.fechaDesde)} · {row.fechaHasta ? `Hasta ${displayDate(row.fechaHasta)} (fecha de transferencia o baja)` : "Sin fecha de cierre"}</p>{row.motivo && <p className="text-sm text-muted-foreground mt-1">{row.motivo}</p>}</Card>)}{!loading && !rows.length && <p className="rounded-xl border p-6 text-muted-foreground">No hay registros para el período seleccionado.</p>}</div>
  </div>
}

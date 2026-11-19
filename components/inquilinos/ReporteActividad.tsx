"use client"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Card } from "@/components/ui/card"
import { REPORT_PERIODS, reportPeriodRange, type ReportPeriod } from "@/lib/report-period"
import { todayInBolivia } from "@/lib/dates"
type Report = { fechaDesde: string; fechaHasta: string; indicadores: { concepto: string; valor: string }[]; nota: string }
export function ReporteActividad() {
  const [period, setPeriod] = useState<ReportPeriod>("MES")
  const [reference, setReference] = useState(todayInBolivia())
  const [range, setRange] = useState(reportPeriodRange("MES"))
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  return <div className="space-y-6 p-4 md:p-8"><h1 className="text-2xl font-bold">Actividad por período</h1><p className="text-muted-foreground">Consulta visitas, reservas, incidencias y expensas emitidas durante un día, una semana, un mes o un año.</p>
    <Card className="p-5"><form className="grid gap-4 md:grid-cols-3" onSubmit={async e => {
      e.preventDefault(); setBusy(true); setError(""); setReport(null)
      try { const response = await fetch(`/api/reportes/actividad?${new URLSearchParams(range)}`, { cache: "no-store" }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "No se pudo consultar el reporte"); setReport(data) } catch (e) { setError(e instanceof Error ? e.message : "No se pudo consultar") } finally { setBusy(false) }
    }}>
      <div><Label htmlFor="activity-period">Tipo de reporte</Label><Select id="activity-period" value={period} onChange={e => { const value = e.target.value as ReportPeriod; setPeriod(value); if (value !== "PERSONALIZADO") setRange(reportPeriodRange(value, reference)) }}>{Object.entries(REPORT_PERIODS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</Select></div>
      {period !== "PERSONALIZADO" && <div><Label htmlFor="activity-reference">Fecha de referencia</Label><Input id="activity-reference" type="date" required value={reference} onChange={e => { setReference(e.target.value); if (e.target.value) setRange(reportPeriodRange(period, e.target.value)) }} /></div>}
      <div><Label htmlFor="activity-from">Desde</Label><Input id="activity-from" type="date" required value={range.fechaDesde} onChange={e => { setPeriod("PERSONALIZADO"); setRange({ ...range, fechaDesde: e.target.value }) }} /></div>
      <div><Label htmlFor="activity-to">Hasta</Label><Input id="activity-to" type="date" required min={range.fechaDesde} value={range.fechaHasta} onChange={e => { setPeriod("PERSONALIZADO"); setRange({ ...range, fechaHasta: e.target.value }) }} /></div>
      <Button disabled={busy}>{busy ? "Consultando…" : "Generar reporte"}</Button>
    </form></Card>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {report && <><div className="flex flex-wrap items-center justify-between gap-4"><h2 className="text-lg font-semibold">Del {report.fechaDesde} al {report.fechaHasta}</h2><Button asChild><a href={`/api/reportes/actividad?${new URLSearchParams({ fechaDesde: report.fechaDesde, fechaHasta: report.fechaHasta, formato: "pdf" })}`}>Descargar PDF</a></Button></div><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{report.indicadores.map(row => <Card key={row.concepto} className="p-5"><p className="text-sm text-muted-foreground">{row.concepto}</p><p className="mt-2 text-3xl font-bold text-primary">{row.valor}</p></Card>)}</div><p className="rounded-xl border p-4 text-sm text-muted-foreground">{report.nota}</p></>}
  </div>
}

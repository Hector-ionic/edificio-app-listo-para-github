"use client"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { todayInBolivia } from "@/lib/dates"

export function BajaPropietario({ id, onDone, tipo = "propietarios" }: { id: string; onDone: () => void; tipo?: "propietarios" | "inquilinos" }) {
  const [open, setOpen] = useState(false)
  const [fecha, setFecha] = useState(todayInBolivia())
  const [motivo, setMotivo] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  return <>
    <Button variant="outline" size="sm" onClick={() => setOpen(true)}>Dar de baja</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Dar de baja a la persona</DialogTitle></DialogHeader>
      <p className="text-sm text-muted-foreground">{tipo === "propietarios" ? "Se cerrarán sus relaciones de propiedad y su acceso. Para una venta, registra primero la transferencia en Historial de propiedad." : "Se cerrarán sus alquileres y su acceso. La fecha de salida debe ser posterior al ingreso."} Los registros anteriores se conservarán.</p>
      <form className="space-y-4" onSubmit={async event => {
        event.preventDefault(); setBusy(true); setError("")
        try {
          const response = await fetch(`/api/${tipo}/${id}/baja`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fecha, motivo }) })
          const data = await response.json(); if (!response.ok) throw new Error(data.error || "No se pudo registrar la baja")
          setOpen(false); onDone()
        } catch (e) { setError(e instanceof Error ? e.message : "No se pudo registrar la baja") } finally { setBusy(false) }
      }}>
        <div><Label htmlFor={`baja-fecha-${id}`}>Fecha de baja</Label><Input id={`baja-fecha-${id}`} type="date" required max={todayInBolivia()} value={fecha} onChange={e => setFecha(e.target.value)} /></div>
        <div><Label htmlFor={`baja-motivo-${id}`}>Motivo</Label><Textarea id={`baja-motivo-${id}`} required minLength={3} maxLength={500} value={motivo} onChange={e => setMotivo(e.target.value)} /></div>
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <Button disabled={busy}>{busy ? "Guardando…" : "Registrar baja y conservar historial"}</Button>
      </form>
    </DialogContent></Dialog>
  </>
}

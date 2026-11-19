"use client"

import { todayInBolivia, calendarDate, dateKey } from "@/lib/dates"

import { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import {
  UserCheck, Plus, X, AlertCircle, Clock,
  CheckCircle2, XCircle
} from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type Visitante = {
  id: string
  nombres: string
  apellidos: string
  documentoIdentidad: string | null
  fechaVisita: string
  estado: "PROGRAMADA" | "EN_CURSO" | "FINALIZADA" | "CANCELADA"
  horaEntrada: string | null
  horaSalida: string | null
  notas: string | null
  unidad: { id: string; numeroNombre: string }
}

type Unidad = {
  unidadId: string
  unidad: { id: string; numeroNombre: string }
}

const visitanteSchema = z.object({
  unidadId: z.string().min(1, "Selecciona tu unidad"),
  nombres: z.string().min(2, "Ingresa los nombres"),
  apellidos: z.string().min(2, "Ingresa los apellidos"),
  documentoIdentidad: z.string().optional(),
  fechaVisita: z.string().min(1, "Selecciona la fecha de visita"),
  notas: z.string().optional(),
})

type VisitanteForm = z.infer<typeof visitanteSchema>

const ESTADO_STYLES = {
  PROGRAMADA: { color: "border-l-blue-500", iconColor: "text-blue-600 dark:text-blue-400", badgeColor: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400", icon: Clock, label: "Programada" },
  EN_CURSO: { color: "border-l-emerald-500", iconColor: "text-emerald-600 dark:text-emerald-400", badgeColor: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400", icon: CheckCircle2, label: "En curso" },
  FINALIZADA: { color: "border-l-gray-500", iconColor: "text-gray-600 dark:text-gray-400", badgeColor: "bg-gray-100 text-gray-700 dark:bg-gray-900/40 dark:text-gray-400", icon: CheckCircle2, label: "Finalizada" },
  CANCELADA: { color: "border-l-red-500", iconColor: "text-red-600 dark:text-red-400", badgeColor: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400", icon: XCircle, label: "Cancelada" },
}

export default function MisVisitantesPage() {
  const [visitantes, setVisitantes] = useState<Visitante[]>([])
  const [misUnidades, setMisUnidades] = useState<Unidad[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const { register, handleSubmit, reset, formState: { errors } } = useForm<VisitanteForm>({
    resolver: zodResolver(visitanteSchema),
  })

  useEffect(() => {
    fetchData()
  }, [])

  async function fetchData() {
    setLoading(true)
    try {
    const [visRes, propRes] = await Promise.all([
      fetch("/api/propietario/mis-visitantes"),
      fetch("/api/propietario/mis-datos"),
    ])
    const [visData, propData] = await Promise.all([
      visRes.json(),
      propRes.json(),
    ])
    if (!visRes.ok || !propRes.ok) throw new Error("No se pudieron cargar las visitas. Comprueba tu sesión y vuelve a intentar.")
    setVisitantes(Array.isArray(visData) ? visData : [])
    setMisUnidades(propData?.unidades ?? [])
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudieron cargar las visitas")
    } finally {
      setLoading(false)
    }
  }

  async function onSubmit(data: VisitanteForm) {
    setSaving(true)
    setError("")
    try {
      const res = await fetch("/api/propietario/mis-visitantes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const err = await res.json()
        setError(err.error ?? "Error al registrar visitante")
        return
      }
      reset()
      setShowForm(false)
      await fetchData()
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudo registrar la visita")
    } finally {
      setSaving(false)
    }
  }

  const hoy = todayInBolivia()
  const visitantesFuturos = visitantes.filter(v => dateKey(v.fechaVisita) >= hoy)
  const visitantesPasados = visitantes.filter(v => dateKey(v.fechaVisita) < hoy)

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Mis Visitantes</h1>
          <p className="text-muted-foreground mt-1">Registra y gestiona las visitas autorizadas</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)} className="gap-2">
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showForm ? "Cancelar" : "Registrar Visitante"}
        </Button>
      </div>

      {!showForm && error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {/* Formulario */}
      {showForm && (
        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="font-semibold mb-4">Autorizar Visitante</h2>
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="unidadId">Mi Unidad *</Label>
              <select
                id="unidadId"
                {...register("unidadId")}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Seleccionar unidad</option>
                {misUnidades.map(u => (
                  <option key={u.unidadId} value={u.unidadId}>{u.unidad.numeroNombre}</option>
                ))}
              </select>
              {errors.unidadId && <p className="text-xs text-destructive">{errors.unidadId.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fechaVisita">Fecha de Visita *</Label>
              <Input
                id="fechaVisita"
                type="date"
                {...register("fechaVisita")}
                min={todayInBolivia()}
              />
              {errors.fechaVisita && <p className="text-xs text-destructive">{errors.fechaVisita.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="nombres">Nombres *</Label>
              <Input id="nombres" placeholder="Nombres del visitante" {...register("nombres")} />
              {errors.nombres && <p className="text-xs text-destructive">{errors.nombres.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="apellidos">Apellidos *</Label>
              <Input id="apellidos" placeholder="Apellidos del visitante" {...register("apellidos")} />
              {errors.apellidos && <p className="text-xs text-destructive">{errors.apellidos.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="documentoIdentidad">CI / Documento</Label>
              <Input id="documentoIdentidad" placeholder="Número de CI o pasaporte" {...register("documentoIdentidad")} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notas">Notas adicionales</Label>
              <Input id="notas" placeholder="Motivo de la visita, etc." {...register("notas")} />
            </div>

            <div className="md:col-span-2">
              <Button type="submit" disabled={saving} className="w-full">
                {saving ? "Registrando..." : "Autorizar Visitante"}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Lista de visitantes */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="rounded-xl border border-border bg-card p-5 animate-pulse h-20" />
          ))}
        </div>
      ) : visitantes.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <UserCheck className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="font-medium">Sin visitantes registrados</p>
          <p className="text-sm text-muted-foreground mt-1">
            Registra visitas anticipadas para agilizar el acceso al edificio
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {visitantesFuturos.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Próximas visitas ({visitantesFuturos.length})
              </h2>
              <div className="space-y-3">
                {visitantesFuturos.map(v => <VisitanteCard key={v.id} visitante={v} />)}
              </div>
            </div>
          )}
          {visitantesPasados.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Historial ({visitantesPasados.length})
              </h2>
              <div className="space-y-3">
                {visitantesPasados.slice(0, 10).map(v => <VisitanteCard key={v.id} visitante={v} />)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function VisitanteCard({ visitante: v }: { visitante: Visitante }) {
  const estilo = ESTADO_STYLES[v.estado]
  const Icon = estilo.icon
  return (
    <div className={`rounded-2xl border border-l-4 bg-card p-5 flex flex-col md:flex-row md:items-center gap-4 ${estilo.color} shadow-sm transition-all hover:shadow-md border-y-border border-r-border`}>
      <div className={`w-12 h-12 rounded-xl bg-muted/50 flex items-center justify-center flex-shrink-0 shadow-sm border border-black/5 dark:border-white/5 ${estilo.iconColor}`}>
        <Icon className="w-6 h-6" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <p className="font-bold text-base">{v.nombres} {v.apellidos}</p>
          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full md:hidden border border-black/5 dark:border-white/5 ${estilo.badgeColor}`}>
            {estilo.label}
          </span>
        </div>
        <p className="text-sm opacity-90">
          {format(calendarDate(v.fechaVisita), "EEEE dd 'de' MMMM", { locale: es })}
          {v.documentoIdentidad && <span className="opacity-75"> · CI: {v.documentoIdentidad}</span>}
        </p>
        <div className="text-sm opacity-80 mt-1 flex gap-3">
          <span><span className="opacity-70">Unidad:</span> <span className="font-medium">{v.unidad.numeroNombre}</span></span>
          {v.notas && <span className="truncate max-w-[200px]"><span className="opacity-70">Notas:</span> <span className="font-medium">{v.notas}</span></span>}
        </div>
      </div>
      <div className="hidden md:flex flex-col items-end gap-1 flex-shrink-0">
        <span className={`text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-full border border-black/5 dark:border-white/5 whitespace-nowrap ${estilo.badgeColor}`}>
          {estilo.label}
        </span>
        {(v.horaEntrada || v.horaSalida) && (
          <div className="text-[11px] opacity-70 text-right mt-1">
            {v.horaEntrada && <div>Entrada: {format(new Date(v.horaEntrada), "HH:mm")}</div>}
            {v.horaSalida && <div>Salida: {format(new Date(v.horaSalida), "HH:mm")}</div>}
          </div>
        )}
      </div>
    </div>
  )
}

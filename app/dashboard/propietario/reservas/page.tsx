"use client"

import { todayInBolivia, calendarDate } from "@/lib/dates"

import { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Calendar, Plus, Clock, CheckCircle2, XCircle, Ban, AlertCircle, X, CalendarDays, List as ListIcon } from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import FullCalendar from "@fullcalendar/react"
import dayGridPlugin from "@fullcalendar/daygrid"
import interactionPlugin from "@fullcalendar/interaction"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

type Reserva = {
  id: string
  fecha: string
  horaInicio: string
  horaFin: string
  motivo: string | null
  estado: "PENDIENTE" | "APROBADA" | "RECHAZADA" | "CANCELADA"
  areaComun: { id: string; nombre: string }
  unidad: { id: string; numeroNombre: string }
}

type AreaComun = {
  id: string
  nombre: string
  horaInicio: string
  horaFin: string
  capacidadMax: number
}

type Unidad = {
  unidadId: string
  unidad: { id: string; numeroNombre: string }
}

const reservaSchema = z.object({
  areaComunId: z.string().min(1, "Selecciona un área"),
  unidadId: z.string().min(1, "Selecciona tu unidad"),
  fecha: z.string().min(1, "Ingresa la fecha"),
  horaInicio: z.string().min(1, "Ingresa hora de inicio"),
  horaFin: z.string().min(1, "Ingresa hora de fin"),
  motivo: z.string().optional(),
})

type ReservaForm = z.infer<typeof reservaSchema>

const ESTADO_STYLES = {
  PENDIENTE: { color: "border-l-yellow-500", iconColor: "text-yellow-600 dark:text-yellow-400", badgeColor: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400", icon: Clock, label: "Pendiente" },
  APROBADA: { color: "border-l-emerald-500", iconColor: "text-emerald-600 dark:text-emerald-400", badgeColor: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400", icon: CheckCircle2, label: "Aprobada" },
  RECHAZADA: { color: "border-l-red-500", iconColor: "text-red-600 dark:text-red-400", badgeColor: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400", icon: XCircle, label: "Rechazada" },
  CANCELADA: { color: "border-l-gray-500", iconColor: "text-gray-600 dark:text-gray-400", badgeColor: "bg-gray-100 text-gray-700 dark:bg-gray-900/40 dark:text-gray-400", icon: Ban, label: "Cancelada" },
}

export default function MisReservasPage() {
  const [reservas, setReservas] = useState<Reserva[]>([])
  const [reservasCalendario, setReservasCalendario] = useState<Reserva[]>([])
  const [areasComunes, setAreasComunes] = useState<AreaComun[]>([])
  const [misUnidades, setMisUnidades] = useState<Unidad[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { register, handleSubmit, reset, formState: { errors } } = useForm<ReservaForm>({
    resolver: zodResolver(reservaSchema)
  })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      setLoading(true)
      const [reservasRes, areasRes, perfilRes, calendarioRes] = await Promise.all([
        fetch("/api/propietario/mis-reservas"),
        fetch("/api/areas-comunes"),
        fetch("/api/propietario/mis-datos"),
        fetch("/api/propietario/calendario-reservas")
      ])

      const [reservasData, areasData, perfilData, calendarioData] = await Promise.all([
        reservasRes.json(),
        areasRes.json(),
        perfilRes.json(),
        calendarioRes.json()
      ])
      if (!reservasRes.ok || !areasRes.ok || !perfilRes.ok || !calendarioRes.ok) {
        throw new Error("No se pudieron cargar las reservas. Comprueba tu sesión y vuelve a intentar.")
      }

      setReservas(reservasData)
      setAreasComunes(areasData)
      setMisUnidades(perfilData.unidades || [])
      setReservasCalendario(calendarioData || [])
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudieron cargar las reservas")
    } finally {
      setLoading(false)
    }
  }

  async function onSubmit(data: ReservaForm) {
    setSaving(true)
    setError("")
    try {
      const res = await fetch("/api/propietario/mis-reservas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const err = await res.json()
        setError(err.error ?? "Error al crear la reserva")
        return
      }
      reset()
      setShowForm(false)
      await fetchData()
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudo guardar la reserva")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Mis Reservas</h1>
          <p className="text-muted-foreground mt-1">Gestiona las reservas de áreas comunes</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)} className="gap-2">
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showForm ? "Cancelar" : "Nueva Reserva"}
        </Button>
      </div>

      {!showForm && error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Tabs defaultValue="calendario" className="w-full">
        <TabsList className="grid w-full grid-cols-2 mb-8 h-14 bg-muted/50 p-1 rounded-2xl">
          <TabsTrigger value="calendario" className="text-base gap-2 rounded-xl data-[state=active]:bg-background data-[state=active]:shadow-sm transition-all">
            <CalendarDays className="w-5 h-5" />
            Calendario General
          </TabsTrigger>
          <TabsTrigger value="lista" className="text-base gap-2 rounded-xl data-[state=active]:bg-background data-[state=active]:shadow-sm transition-all">
            <ListIcon className="w-5 h-5" />
            Mis Reservas
          </TabsTrigger>
        </TabsList>

        <TabsContent value="calendario" className="mt-0 outline-none">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <div className="mb-6">
              <h2 className="text-lg font-semibold mb-2">Disponibilidad de Áreas Comunes</h2>
              <p className="text-sm text-muted-foreground">Revisa las fechas ocupadas antes de solicitar una reserva.</p>
            </div>
            {loading ? (
              <div className="h-[600px] flex items-center justify-center border rounded-xl bg-muted/20">
                <div className="animate-pulse flex flex-col items-center gap-4">
                  <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                  <p className="text-muted-foreground text-sm">Cargando calendario...</p>
                </div>
              </div>
            ) : (
              <div className="border rounded-xl p-4 bg-background overflow-hidden">
                <style>{`
                  .fc-theme-standard td, .fc-theme-standard th { border-color: var(--border); }
                  .fc-theme-standard .fc-scrollgrid { border-color: var(--border); }
                  .fc-button-primary { background-color: var(--primary) !important; border-color: var(--primary) !important; }
                  .fc-button-primary:not(:disabled):active, .fc-button-primary:not(:disabled).fc-button-active {
                    background-color: var(--primary) !important; border-color: var(--primary) !important; opacity: 0.8;
                  }
                  .fc-event { cursor: pointer; border-radius: 4px; padding: 2px 4px; border: none; font-size: 0.75rem; }
                  .dark .fc { --fc-page-bg-color: transparent; --fc-neutral-bg-color: var(--muted); --fc-neutral-text-color: var(--foreground); --fc-border-color: var(--border); }
                `}</style>
                <FullCalendar
                  plugins={[dayGridPlugin, interactionPlugin]}
                  initialView="dayGridMonth"
                  locale={es}
                  headerToolbar={{
                    left: 'prev,next today',
                    center: 'title',
                    right: 'dayGridMonth,dayGridWeek'
                  }}
                  events={reservasCalendario.map(r => ({
                    id: r.id,
                    title: `${r.areaComun.nombre} (${r.horaInicio}-${r.horaFin})`,
                    start: `${new Date(r.fecha).toISOString().split('T')[0]}T${r.horaInicio}:00`,
                    end: `${new Date(r.fecha).toISOString().split('T')[0]}T${r.horaFin}:00`,
                    backgroundColor: r.estado === 'PENDIENTE' ? '#eab308' : '#10b981', // yellow-500 : emerald-500
                    extendedProps: { ...r }
                  }))}
                  height={650}
                  dayMaxEvents={true}
                  eventClick={(info) => {
                    const r = info.event.extendedProps
                    alert(`Reserva: ${r.areaComun.nombre}\nEstado: ${r.estado}\nHorario: ${r.horaInicio} - ${r.horaFin}\nUnidad: ${r.unidad?.numeroNombre || 'N/A'}`)
                  }}
                />
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="lista" className="mt-0 outline-none space-y-6">
          {/* Formulario */}
          {showForm && (
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
              <h2 className="font-semibold mb-4">Solicitar Reserva</h2>
              {error && (
                <div className="mb-4 p-3 rounded-xl bg-destructive/10 text-destructive text-sm flex items-center gap-2">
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
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus-visible:ring-1 focus-visible:outline-none transition-colors"
                  >
                    <option value="">Seleccionar unidad</option>
                    {misUnidades.map(u => (
                      <option key={u.unidadId} value={u.unidadId}>{u.unidad.numeroNombre}</option>
                    ))}
                  </select>
                  {errors.unidadId && <p className="text-xs text-destructive">{errors.unidadId.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="areaComunId">Área Común *</Label>
                  <select
                    id="areaComunId"
                    {...register("areaComunId")}
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus-visible:ring-1 focus-visible:outline-none transition-colors"
                  >
                    <option value="">Seleccionar área</option>
                    {areasComunes.map(a => (
                      <option key={a.id} value={a.id}>{a.nombre} ({a.horaInicio} - {a.horaFin})</option>
                    ))}
                  </select>
                  {errors.areaComunId && <p className="text-xs text-destructive">{errors.areaComunId.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="fecha">Fecha *</Label>
                  <Input className="rounded-xl" id="fecha" type="date" {...register("fecha")} min={todayInBolivia()} />
                  {errors.fecha && <p className="text-xs text-destructive">{errors.fecha.message}</p>}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="horaInicio">Hora Inicio *</Label>
                    <Input className="rounded-xl" id="horaInicio" type="time" {...register("horaInicio")} />
                    {errors.horaInicio && <p className="text-xs text-destructive">{errors.horaInicio.message}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="horaFin">Hora Fin *</Label>
                    <Input className="rounded-xl" id="horaFin" type="time" {...register("horaFin")} />
                    {errors.horaFin && <p className="text-xs text-destructive">{errors.horaFin.message}</p>}
                  </div>
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <Label htmlFor="motivo">Motivo (opcional)</Label>
                  <Input className="rounded-xl" id="motivo" placeholder="Ej: Reunión familiar, cumpleaños..." {...register("motivo")} />
                </div>

                <div className="md:col-span-2 mt-2">
                  <Button type="submit" disabled={saving} className="w-full rounded-xl h-11">
                    {saving ? "Enviando solicitud..." : "Solicitar Reserva"}
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* Lista de reservas */}
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="rounded-2xl border border-border bg-card p-5 animate-pulse h-24" />
              ))}
            </div>
          ) : reservas.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-12 text-center shadow-sm">
              <Calendar className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="font-medium text-lg">Sin reservas registradas</p>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
                No tienes reservas de áreas comunes. Puedes solicitar una usando el botón &quot;Nueva Reserva&quot;.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reservas.map(reserva => {
                const estilo = ESTADO_STYLES[reserva.estado]
                const Icon = estilo.icon
                return (
                  <div key={reserva.id} className={`rounded-2xl border border-l-4 bg-card p-5 flex flex-col md:flex-row md:items-center gap-4 ${estilo.color} shadow-sm transition-all hover:shadow-md border-y-border border-r-border`}>
                    <div className={`w-12 h-12 rounded-xl bg-muted/50 flex items-center justify-center flex-shrink-0 shadow-sm border border-black/5 dark:border-white/5 ${estilo.iconColor}`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-bold text-base">{reserva.areaComun.nombre}</p>
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full md:hidden border border-black/5 dark:border-white/5 ${estilo.badgeColor}`}>
                          {estilo.label}
                        </span>
                      </div>
                      <p className="text-sm opacity-90 flex items-center gap-1.5">
                        <CalendarDays className="w-4 h-4 opacity-70" />
                        {format(calendarDate(reserva.fecha), "EEEE dd 'de' MMMM, yyyy", { locale: es })}
                        {" "} · {reserva.horaInicio} - {reserva.horaFin}
                      </p>
                      <div className="text-sm opacity-80 mt-1 flex gap-3">
                        <span><span className="opacity-70">Unidad:</span> <span className="font-medium">{reserva.unidad.numeroNombre}</span></span>
                        {reserva.motivo && <span><span className="opacity-70">Motivo:</span> <span className="font-medium truncate max-w-[200px] inline-block align-bottom">{reserva.motivo}</span></span>}
                      </div>
                    </div>
                    <span className={`hidden md:inline-flex text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-full border border-black/5 dark:border-white/5 whitespace-nowrap ${estilo.badgeColor}`}>
                      {estilo.label}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

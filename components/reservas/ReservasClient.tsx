"use client"

import { todayInBolivia, calendarDate } from "@/lib/dates"

import { useState } from "react"
import { useReservas } from "@/hooks/useReservas"
import { useUnidades } from "@/hooks/useUnidades"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import FullCalendar from "@fullcalendar/react"
import dayGridPlugin from "@fullcalendar/daygrid"
import interactionPlugin from "@fullcalendar/interaction"
import { Calendar, Plus, CheckCircle, XCircle } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { ReservaFormData, EstadoReserva } from "@/types/reserva"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default function ReservasClient() {
  const { reservas, areasComunes, createReserva, updateReserva, isLoading } = useReservas()
  const { unidades } = useUnidades()

  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [formData, setFormData] = useState<ReservaFormData>({
    areaComunId: "",
    unidadId: "",
    fecha: todayInBolivia(),
    horaInicio: "10:00",
    horaFin: "12:00",
    motivo: "",
    estado: "PENDIENTE",
  })

  // Format events for FullCalendar
  const calendarEvents = reservas.map((reserva) => {
    // Colores basados en estado
    let color = "#3b82f6" // blue
    if (reserva.estado === "APROBADA") color = "#22c55e" // green
    if (reserva.estado === "RECHAZADA" || reserva.estado === "CANCELADA") color = "#ef4444" // red
    if (reserva.estado === "PENDIENTE") color = "#eab308" // yellow

    return {
      id: reserva.id,
      title: `${reserva.areaComun.nombre} - Dpto ${reserva.unidad.numeroNombre}`,
      date: reserva.fecha.split("T")[0],
      color,
      extendedProps: {
        ...reserva,
      },
    }
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createReserva(formData)
      setIsDialogOpen(false)
      setFormData({
        areaComunId: areasComunes[0]?.id || "",
        unidadId: unidades[0]?.id || "",
        fecha: todayInBolivia(),
        horaInicio: "10:00",
        horaFin: "12:00",
        motivo: "",
        estado: "PENDIENTE",
      })
    } catch (error) {
      console.error(error)
    }
  }

  const handleUpdateEstado = async (id: string, estado: EstadoReserva) => {
    try {
      await updateReserva({ id, data: { estado } })
    } catch (error) {
      console.error(error)
    }
  }

  const getEstadoBadge = (estado: EstadoReserva) => {
    switch (estado) {
      case "PENDIENTE":
        return <Badge variant="outline" className="text-yellow-600 bg-yellow-50 border-yellow-200 dark:text-yellow-400 dark:bg-yellow-900/20 dark:border-yellow-800/50">Pendiente</Badge>
      case "APROBADA":
        return <Badge variant="outline" className="text-green-600 bg-green-50 border-green-200 dark:text-green-400 dark:bg-green-900/20 dark:border-green-800/50">Aprobada</Badge>
      case "RECHAZADA":
        return <Badge variant="destructive">Rechazada</Badge>
      case "CANCELADA":
        return <Badge variant="secondary">Cancelada</Badge>
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-medium">Gestión de Reservas</h3>
          <p className="text-sm text-muted-foreground">
            Administra las reservas de áreas comunes del edificio
          </p>
        </div>
        
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => {
              if (areasComunes.length > 0 && unidades.length > 0 && !formData.areaComunId) {
                setFormData(prev => ({ ...prev, areaComunId: areasComunes[0].id, unidadId: unidades[0].id }))
              }
            }}>
              <Plus className="w-4 h-4 mr-2" />
              Nueva Reserva
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <form onSubmit={handleSubmit}>
              <DialogHeader>
                <DialogTitle>Nueva Reserva</DialogTitle>
                <DialogDescription>
                  Crea una nueva reserva para un área común.
                </DialogDescription>
              </DialogHeader>
              
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="unidadId">Unidad / Departamento</Label>
                  <select 
                    id="unidadId" required
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                    value={formData.unidadId}
                    onChange={(e) => setFormData({...formData, unidadId: e.target.value})}
                  >
                    <option value="" disabled>Seleccione una unidad</option>
                    {unidades.map(u => (
                      <option key={u.id} value={u.id}>
                        {u.numeroNombre} - Bloque {u.bloque.replace("BLOQUE_", "")}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="areaComunId">Área Común</Label>
                  <select 
                    id="areaComunId" required
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                    value={formData.areaComunId}
                    onChange={(e) => setFormData({...formData, areaComunId: e.target.value})}
                  >
                    <option value="" disabled>Seleccione un área</option>
                    {areasComunes.map(a => (
                      <option key={a.id} value={a.id}>
                        {a.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="fecha">Fecha</Label>
                  <Input 
                    id="fecha" type="date" required
                    value={formData.fecha}
                    onChange={(e) => setFormData({...formData, fecha: e.target.value})}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="horaInicio">Hora Inicio</Label>
                    <Input 
                      id="horaInicio" type="time" required
                      value={formData.horaInicio}
                      onChange={(e) => setFormData({...formData, horaInicio: e.target.value})}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="horaFin">Hora Fin</Label>
                    <Input 
                      id="horaFin" type="time" required
                      value={formData.horaFin}
                      onChange={(e) => setFormData({...formData, horaFin: e.target.value})}
                    />
                  </div>
                </div>
                
                <div className="grid gap-2">
                  <Label htmlFor="motivo">Motivo (Opcional)</Label>
                  <Input 
                    id="motivo" placeholder="Ej. Cumpleaños, Reunión..."
                    value={formData.motivo || ""}
                    onChange={(e) => setFormData({...formData, motivo: e.target.value})}
                  />
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit">Guardar Reserva</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="calendar" className="w-full">
        <TabsList>
          <TabsTrigger value="calendar">Calendario</TabsTrigger>
          <TabsTrigger value="list">Lista de Reservas</TabsTrigger>
        </TabsList>
        
        <TabsContent value="calendar" className="mt-4 bg-card p-4 rounded-2xl border shadow-sm">
          {isLoading ? (
            <div className="h-[600px] flex items-center justify-center">Cargando calendario...</div>
          ) : (
            <div className="h-[600px]">
              <FullCalendar
                plugins={[dayGridPlugin, interactionPlugin]}
                initialView="dayGridMonth"
                locale="es"
                events={calendarEvents}
                height="100%"
                headerToolbar={{
                  left: 'prev,next today',
                  center: 'title',
                  right: 'dayGridMonth,dayGridWeek'
                }}
              />
            </div>
          )}
        </TabsContent>
        
        <TabsContent value="list" className="mt-4">
          <div className="bg-card rounded-md border">
            <div className="grid gap-4 p-4">
              {reservas.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground flex flex-col items-center">
                  <Calendar className="w-8 h-8 mb-2 opacity-20" />
                  <p>No hay reservas registradas</p>
                </div>
              ) : (
                reservas.map(reserva => (
                  <div key={reserva.id} className="flex items-center justify-between p-4 border rounded-lg bg-background">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-lg">{reserva.areaComun.nombre}</span>
                        {getEstadoBadge(reserva.estado)}
                      </div>
                      <p className="text-sm font-medium">Dpto {reserva.unidad.numeroNombre} (Bloque {reserva.unidad.bloque.replace("BLOQUE_", "")})</p>
                      <p className="text-sm text-muted-foreground mt-1">
                        {format(calendarDate(reserva.fecha), "EEEE, d 'de' MMMM", { locale: es })}
                        {" · "}
                        {reserva.horaInicio} - {reserva.horaFin}
                      </p>
                      {reserva.motivo && <p className="text-xs text-muted-foreground mt-1">Motivo: {reserva.motivo}</p>}
                    </div>
                    
                    <div className="flex gap-2">
                      {reserva.estado === "PENDIENTE" && (
                        <>
                          <Button size="sm" variant="outline" className="text-green-600 hover:text-green-700 hover:bg-green-50" onClick={() => handleUpdateEstado(reserva.id, "APROBADA")}>
                            <CheckCircle className="w-4 h-4 mr-1" /> Aprobar
                          </Button>
                          <Button size="sm" variant="outline" className="text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => handleUpdateEstado(reserva.id, "RECHAZADA")}>
                            <XCircle className="w-4 h-4 mr-1" /> Rechazar
                          </Button>
                        </>
                      )}
                      {reserva.estado === "APROBADA" && (
                        <Button size="sm" variant="outline" onClick={() => handleUpdateEstado(reserva.id, "CANCELADA")}>
                          Cancelar
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

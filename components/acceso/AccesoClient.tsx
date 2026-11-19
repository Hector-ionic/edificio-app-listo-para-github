"use client"

import { todayInBolivia, calendarDate } from "@/lib/dates"

import { useState, useEffect } from "react"
import { format } from "date-fns"
import { DoorOpen, Plus, Search, CheckCircle, LogOut, QrCode } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"

type EstadoVisita = "PROGRAMADA" | "EN_CURSO" | "FINALIZADA" | "CANCELADA"

interface Visitante {
  id: string
  unidadId: string
  nombres: string
  apellidos: string
  documentoIdentidad: string | null
  qrToken: string
  fechaVisita: string
  estado: EstadoVisita
  horaEntrada: string | null
  horaSalida: string | null
  notas: string | null
  unidad: {
    numeroNombre: string
    bloque: string
  }
}

interface Unidad {
  id: string
  numeroNombre: string
  bloque: string
}

export default function AccesoClient() {
  const [visitantes, setVisitantes] = useState<Visitante[]>([])
  const [unidades, setUnidades] = useState<Unidad[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")

  // Form state
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [qrDialogOpen, setQrDialogOpen] = useState(false)
  const [selectedVisitante, setSelectedVisitante] = useState<Visitante | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    nombres: "",
    apellidos: "",
    documentoIdentidad: "",
    unidadId: "",
    fechaVisita: todayInBolivia(),
    notas: "",
  })

  useEffect(() => {
    fetchVisitantes()
    fetchUnidades()
  }, [])

  const fetchVisitantes = async () => {
    try {
      const response = await fetch("/api/visitantes")
      if (response.ok) {
        const data = await response.json()
        setVisitantes(data)
      }
    } catch (error) {
      console.error("Error fetching visitantes:", error)
    } finally {
      setLoading(false)
    }
  }

  const fetchUnidades = async () => {
    try {
      const response = await fetch("/api/unidades")
      if (response.ok) {
        const data = await response.json()
        setUnidades(data)
        if (data.length > 0) {
          setFormData(prev => ({ ...prev, unidadId: data[0].id }))
        }
      }
    } catch (error) {
      console.error("Error fetching unidades:", error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      const response = await fetch("/api/visitantes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      if (response.ok) {
        setIsDialogOpen(false)
        setFormData({
          nombres: "", apellidos: "", documentoIdentidad: "",
          unidadId: unidades[0]?.id || "",
          fechaVisita: todayInBolivia(), notas: ""
        })
        fetchVisitantes()
      }
    } catch (error) {
      console.error("Error saving visitante:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const updateEstado = async (id: string, nuevoEstado: EstadoVisita) => {
    try {
      const response = await fetch(`/api/visitantes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: nuevoEstado }),
      })
      if (response.ok) {
        fetchVisitantes()
      }
    } catch (error) {
      console.error("Error updating estado:", error)
    }
  }

  const getEstadoBadge = (estado: EstadoVisita) => {
    switch (estado) {
      case "PROGRAMADA":
        return <Badge variant="outline" className="text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800/50">Por llegar</Badge>
      case "EN_CURSO":
        return <Badge variant="outline" className="text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800/50">En Edificio</Badge>
      case "FINALIZADA":
        return <Badge variant="outline" className="text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-900/20 border-gray-200 dark:border-gray-800/50">Ya salió</Badge>
      case "CANCELADA":
        return <Badge variant="outline" className="text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800/50">Cancelada</Badge>
    }
  }

  const filtered = visitantes.filter(v =>
    `${v.nombres} ${v.apellidos}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
    v.unidad.numeroNombre.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar visitante o Dpto..."
              className="pl-9 h-10 w-[300px] bg-muted/50 border-muted-foreground/20 rounded-full transition-colors hover:bg-muted/80 focus-visible:ring-1"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="rounded-full px-6 h-10 shadow-sm hover:shadow transition-all">
              <Plus className="w-4 h-4 mr-2" />
              Registrar Visita
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <form onSubmit={handleSubmit}>
              <DialogHeader>
                <DialogTitle>Registrar Visitante</DialogTitle>
                <DialogDescription>
                  Ingresa los datos de la persona que ingresará al edificio.
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="nombres">Nombres</Label>
                    <Input
                      id="nombres" required
                      value={formData.nombres}
                      onChange={(e) => setFormData({...formData, nombres: e.target.value})}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="apellidos">Apellidos</Label>
                    <Input
                      id="apellidos" required
                      value={formData.apellidos}
                      onChange={(e) => setFormData({...formData, apellidos: e.target.value})}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="documento">Carnet de Identidad</Label>
                    <Input
                      id="documento"
                      value={formData.documentoIdentidad}
                      onChange={(e) => setFormData({...formData, documentoIdentidad: e.target.value})}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="fecha">Fecha</Label>
                    <Input
                      id="fecha" type="date" required
                      value={formData.fechaVisita}
                      onChange={(e) => setFormData({...formData, fechaVisita: e.target.value})}
                    />
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="unidadId">Departamento de Destino</Label>
                  <select
                    id="unidadId" required
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    value={formData.unidadId}
                    onChange={(e) => setFormData({...formData, unidadId: e.target.value})}
                  >
                    {unidades.map(u => (
                      <option key={u.id} value={u.id}>
                        {u.numeroNombre} - Bloque {u.bloque.replace("BLOQUE_", "")}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="notas">Notas / Motivo</Label>
                  <Input
                    id="notas" placeholder="Ej. Delivery, Mantenimiento..."
                    value={formData.notas}
                    onChange={(e) => setFormData({...formData, notas: e.target.value})}
                  />
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={isSubmitting || unidades.length === 0}>
                  Registrar
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
        <Dialog open={qrDialogOpen} onOpenChange={setQrDialogOpen}>
          <DialogContent className="sm:max-w-[400px]">
            <DialogHeader>
              <DialogTitle>Código QR de Acceso</DialogTitle>
              <DialogDescription>
                Muestra este código en portería para registrar el ingreso.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col items-center justify-center p-6 space-y-6">
              {selectedVisitante && (
                <>
                  <div className="bg-card p-4 rounded-2xl shadow-sm border">
                    <QRCodeSVG
                      value={`${window.location.origin}/validar-acceso?v=${selectedVisitante.id}&t=${encodeURIComponent(selectedVisitante.qrToken)}`}
                      size={200}
                      level="H"
                      includeMargin
                    />
                  </div>
                  <div className="text-center space-y-1">
                    <h4 className="font-semibold text-lg">{selectedVisitante.nombres} {selectedVisitante.apellidos}</h4>
                    <p className="text-muted-foreground">Destino: Dpto {selectedVisitante.unidad.numeroNombre}</p>
                    <p className="text-sm font-medium">Fecha: {format(calendarDate(selectedVisitante.fechaVisita), "dd/MM/yyyy")}</p>
                  </div>
                </>
              )}
            </div>
            <DialogFooter>
              <Button onClick={() => setQrDialogOpen(false)} className="w-full">Cerrar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="rounded-2xl border bg-card overflow-hidden shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Visitante</TableHead>
              <TableHead>Destino</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Horarios</TableHead>
              <TableHead className="text-right">Acciones Rápidas</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center">
                  Cargando visitas...
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center">
                  <div className="flex flex-col items-center justify-center text-muted-foreground">
                    <DoorOpen className="h-8 w-8 mb-2 opacity-20" />
                    <p>No hay visitantes registrados</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((v) => (
                <TableRow key={v.id}>
                  <TableCell className="font-medium">
                    {v.nombres} {v.apellidos}
                    {v.documentoIdentidad && (
                      <div className="text-xs text-muted-foreground mt-0.5">
                        CI: {v.documentoIdentidad}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="font-medium">{v.unidad.numeroNombre}</span>
                    <div className="text-xs text-muted-foreground">
                      Bloque {v.unidad.bloque.replace("BLOQUE_", "")}
                    </div>
                  </TableCell>
                  <TableCell>{getEstadoBadge(v.estado)}</TableCell>
                  <TableCell>
                    <div className="text-xs space-y-1">
                      <div>Fecha: <span className="font-medium text-foreground">{format(calendarDate(v.fechaVisita), "dd/MM/yyyy")}</span></div>
                      {v.horaEntrada && <div className="text-emerald-600 dark:text-emerald-400 font-medium">Entró: {format(new Date(v.horaEntrada), "HH:mm")}</div>}
                      {v.horaSalida && <div className="text-muted-foreground">Salió: {format(new Date(v.horaSalida), "HH:mm")}</div>}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      {v.estado === "PROGRAMADA" && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            className="rounded-full bg-background hover:bg-muted"
                            onClick={() => {
                              setSelectedVisitante(v)
                              setQrDialogOpen(true)
                            }}
                          >
                            <QrCode className="w-4 h-4 mr-1 text-muted-foreground" />
                            QR
                          </Button>
                          <Button size="sm" onClick={() => updateEstado(v.id, "EN_CURSO")} className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm">
                            <CheckCircle className="w-4 h-4 mr-1" />
                            Entrada
                          </Button>
                        </>
                      )}
                      {v.estado === "EN_CURSO" && (
                        <Button size="sm" variant="outline" className="rounded-full hover:bg-muted" onClick={() => updateEstado(v.id, "FINALIZADA")}>
                          <LogOut className="w-4 h-4 mr-1 text-muted-foreground" />
                          Salida
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

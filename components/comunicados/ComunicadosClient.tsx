"use client"

import { useState, useEffect } from "react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { Megaphone, Plus, Search, Edit, Trash2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react"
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

// Types
type Prioridad = "BAJA" | "MEDIA" | "ALTA"

interface Comunicado {
  id: string
  titulo: string
  contenido: string
  prioridad: Prioridad
  fechaExpiracion: string | null
  activo: boolean
  createdAt: string
}

export default function ComunicadosClient() {
  const [comunicados, setComunicados] = useState<Comunicado[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const PAGE_SIZE = 10

  // Form state
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    titulo: "",
    contenido: "",
    prioridad: "MEDIA",
    fechaExpiracion: "",
  })

  useEffect(() => {
    fetchComunicados()
  }, [])

  const fetchComunicados = async () => {
    try {
      const response = await fetch("/api/comunicados")
      if (response.ok) {
        const data = await response.json()
        setComunicados(data)
      }
    } catch (error) {
      console.error("Error fetching comunicados:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      const url = editingId ? `/api/comunicados/${editingId}` : "/api/comunicados"
      const method = editingId ? "PATCH" : "POST"

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      if (response.ok) {
        setIsDialogOpen(false)
        setEditingId(null)
        setFormData({ titulo: "", contenido: "", prioridad: "MEDIA", fechaExpiracion: "" })
        fetchComunicados() // Refrescar tabla
      }
    } catch (error) {
      console.error("Error saving comunicado:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("¿Estás seguro de eliminar este comunicado?")) return
    
    try {
      const response = await fetch(`/api/comunicados/${id}`, {
        method: "DELETE",
      })
      if (response.ok) {
        fetchComunicados()
      }
    } catch (error) {
      console.error("Error deleting comunicado:", error)
    }
  }

  const handleEdit = (comunicado: Comunicado) => {
    setEditingId(comunicado.id)
    setFormData({
      titulo: comunicado.titulo,
      contenido: comunicado.contenido,
      prioridad: comunicado.prioridad,
      fechaExpiracion: comunicado.fechaExpiracion ? comunicado.fechaExpiracion.split("T")[0] : "",
    })
    setIsDialogOpen(true)
  }

  const getPrioridadBadge = (prioridad: Prioridad) => {
    switch (prioridad) {
      case "ALTA":
        return <Badge variant="destructive">Alta</Badge>
      case "MEDIA":
        return <Badge variant="default" className="bg-yellow-500 hover:bg-yellow-600">Media</Badge>
      case "BAJA":
        return <Badge variant="outline" className="text-muted-foreground">Baja</Badge>
    }
  }

  const filteredComunicados = comunicados.filter(c => 
    c.titulo.toLowerCase().includes(searchQuery.toLowerCase()) || 
    c.contenido.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const totalPages = Math.ceil(filteredComunicados.length / PAGE_SIZE)
  const startIndex = (currentPage - 1) * PAGE_SIZE
  const paginatedComunicados = filteredComunicados.slice(startIndex, startIndex + PAGE_SIZE)
  const goToPage = (page: number) => setCurrentPage(Math.max(1, Math.min(page, totalPages)))

  return (
    <div className="space-y-4">
      {/* Barra de Herramientas */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar comunicados..."
              className="pl-8 w-[300px]"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1) }}
            />
          </div>
        </div>

        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open)
          if (!open) {
            setEditingId(null)
            setFormData({ titulo: "", contenido: "", prioridad: "MEDIA", fechaExpiracion: "" })
          }
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Nuevo Comunicado
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[525px]">
            <form onSubmit={handleSubmit}>
              <DialogHeader>
                <DialogTitle>{editingId ? "Editar Comunicado" : "Crear Comunicado"}</DialogTitle>
                <DialogDescription>
                  {editingId ? "Modifica los datos del comunicado." : "Publica un aviso para que lo vean todos los residentes del edificio."}
                </DialogDescription>
              </DialogHeader>
              
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="titulo">Título del aviso</Label>
                  <Input 
                    id="titulo" 
                    placeholder="Ej. Corte programado de agua" 
                    required 
                    value={formData.titulo}
                    onChange={(e) => setFormData({...formData, titulo: e.target.value})}
                  />
                </div>
                
                <div className="grid gap-2">
                  <Label htmlFor="contenido">Contenido</Label>
                  <textarea 
                    id="contenido"
                    className="flex min-h-[100px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                    placeholder="Escribe los detalles aquí..."
                    required
                    value={formData.contenido}
                    onChange={(e) => setFormData({...formData, contenido: e.target.value})}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="prioridad">Prioridad</Label>
                    <select 
                      id="prioridad"
                      className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      value={formData.prioridad}
                      onChange={(e) => setFormData({...formData, prioridad: e.target.value as Prioridad})}
                    >
                      <option value="BAJA">Baja</option>
                      <option value="MEDIA">Media</option>
                      <option value="ALTA">Alta (Urgente)</option>
                    </select>
                  </div>
                  
                  <div className="grid gap-2">
                    <Label htmlFor="fechaExpiracion">Fecha de expiración (opcional)</Label>
                    <Input 
                      id="fechaExpiracion" 
                      type="date" 
                      value={formData.fechaExpiracion}
                      onChange={(e) => setFormData({...formData, fechaExpiracion: e.target.value})}
                    />
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Guardando..." : (editingId ? "Guardar Cambios" : "Publicar Comunicado")}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Tabla de Resultados */}
      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Título</TableHead>
              <TableHead>Prioridad</TableHead>
              <TableHead>Fecha de Publicación</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center">
                  Cargando comunicados...
                </TableCell>
              </TableRow>
            ) : filteredComunicados.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center">
                  <div className="flex flex-col items-center justify-center text-muted-foreground">
                    <Megaphone className="h-8 w-8 mb-2 opacity-20" />
                    <p>No hay comunicados activos</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              paginatedComunicados.map((comunicado) => (
                <TableRow key={comunicado.id}>
                  <TableCell className="font-medium">
                    {comunicado.titulo}
                    <div className="text-xs text-muted-foreground line-clamp-1 mt-1">
                      {comunicado.contenido}
                    </div>
                  </TableCell>
                  <TableCell>{getPrioridadBadge(comunicado.prioridad)}</TableCell>
                  <TableCell>
                    {format(new Date(comunicado.createdAt), "d 'de' MMMM, yyyy", { locale: es })}
                  </TableCell>
                  <TableCell>
                    {comunicado.activo ? (
                      <Badge variant="outline" className="text-green-600 bg-green-50 border-green-200">Activo</Badge>
                    ) : (
                      <Badge variant="outline" className="text-muted-foreground">Archivado</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(comunicado)}>
                        <Edit className="w-4 h-4 text-blue-600" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(comunicado.id)}>
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-2">
          <div className="text-sm text-muted-foreground">
            Mostrando {startIndex + 1} a {Math.min(startIndex + PAGE_SIZE, filteredComunicados.length)} de {filteredComunicados.length} comunicados
          </div>
          <div className="flex items-center space-x-2">
            <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => goToPage(1)} disabled={currentPage === 1}>
              <ChevronsLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => goToPage(currentPage - 1)} disabled={currentPage === 1}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium px-2">Página {currentPage} de {totalPages}</span>
            <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => goToPage(currentPage + 1)} disabled={currentPage === totalPages}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => goToPage(totalPages)} disabled={currentPage === totalPages}>
              <ChevronsRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

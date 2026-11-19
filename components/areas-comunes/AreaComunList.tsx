"use client"

import { useState } from "react"
import { Trash2, Edit, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { DataTable, type Column } from "@/components/ui/data-table"
import { type AreaComun } from "@/types/area-comun"

interface AreaComunListProps {
  areas: AreaComun[]
  onEdit: (area: AreaComun) => void
  onDelete: (id: string) => void
  onCreate: () => void
  isLoading?: boolean
}

export function AreaComunList({
  areas,
  onEdit,
  onDelete,
  onCreate,
  isLoading = false,
}: AreaComunListProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const handleDelete = async (id: string) => {
    if (confirm("¿Está seguro de eliminar esta área común?")) {
      setDeletingId(id)
      await onDelete(id)
      setDeletingId(null)
    }
  }

  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="flex justify-center items-center h-32">
          <p className="text-muted-foreground">Cargando áreas comunes...</p>
        </div>
      </Card>
    )
  }

  const columns: Column<AreaComun>[] = [
    {
      header: "Nombre",
      cell: (area) => (
        <div>
          <p className="font-medium">{area.nombre}</p>
          {area.descripcion && (
            <p className="text-sm text-muted-foreground font-normal">
              {area.descripcion}
            </p>
          )}
        </div>
      ),
    },
    {
      header: "Capacidad Max.",
      cell: (area) => `${area.capacidadMax} personas`,
    },
    {
      header: "Horario",
      cell: (area) => `${area.horaInicio} - ${area.horaFin}`,
    },
    {
      header: "Estado",
      cell: (area) => (
        <Badge variant={area.activa ? "default" : "secondary"}>
          {area.activa ? "Activa" : "Inactiva"}
        </Badge>
      ),
    },
    {
      header: "Acciones",
      className: "text-right",
      cell: (area) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => onEdit(area)}
            title="Editar"
          >
            <Edit className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => handleDelete(area.id)}
            disabled={deletingId === area.id}
            title="Eliminar"
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Gestión de Áreas Comunes</h2>
          <p className="text-muted-foreground">
            Total de áreas: {areas.length}
          </p>
        </div>
        <Button onClick={onCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nueva Área
        </Button>
      </div>

      <DataTable
        data={areas}
        columns={columns}
        searchKey="nombre"
        searchPlaceholder="Buscar áreas comunes..."
        emptyMessage={
          <div className="flex flex-col items-center py-8">
            <p className="text-muted-foreground mb-4">No hay áreas comunes registradas</p>
            {areas.length === 0 && (
              <Button variant="link" onClick={onCreate}>
                Crear la primera área común
              </Button>
            )}
          </div>
        }
      />
    </div>
  )
}

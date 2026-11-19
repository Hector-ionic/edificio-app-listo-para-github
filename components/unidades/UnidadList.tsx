"use client"

import { useState } from "react"
import Link from "next/link"
import { dateKey } from "@/lib/dates"
import { Trash2, Edit, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { DataTable, type Column } from "@/components/ui/data-table"
import {
  type Unidad,
  BloqueLabels,
  PisoLabels,
  TipoUnidadLabels,
  EstadoUnidadLabels,
} from "@/types/unidad"

interface UnidadListProps {
  unidades: Unidad[]
  onEdit: (unidad: Unidad) => void
  onDelete: (id: string) => void
  onCreate: () => void
  isLoading?: boolean
}

export function UnidadList({
  unidades,
  onEdit,
  onDelete,
  onCreate,
  isLoading = false,
}: UnidadListProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const handleDelete = async (id: string) => {
    if (confirm("¿Está seguro de eliminar esta unidad?")) {
      setDeletingId(id)
      await onDelete(id)
      setDeletingId(null)
    }
  }

  const getEstadoBadgeVariant = (estado: string) => {
    switch (estado) {
      case "HABITADO_PROPIETARIO":
        return "default"
      case "ALQUILADO":
        return "secondary"
      case "DESOCUPADO":
        return "destructive"
      default:
        return "default"
    }
  }

  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="flex justify-center items-center h-32">
          <p className="text-muted-foreground">Cargando unidades...</p>
        </div>
      </Card>
    )
  }

  const columns: Column<Unidad>[] = [
    {
      header: "Número/Nombre",
      accessorKey: "numeroNombre",
      className: "font-medium",
    },
    {
      header: "Bloque",
      cell: (u) => BloqueLabels[u.bloque],
    },
    {
      header: "Piso",
      cell: (u) => PisoLabels[u.piso],
    },
    {
      header: "Tipo",
      cell: (u) => TipoUnidadLabels[u.tipoUnidad],
    },
    {
      header: "Superficie",
      cell: (u) => `${u.superficie} m²`,
    },
    {
      header: "Dorm/Baños",
      cell: (u) => `${u.dormitorios}/${u.banos}`,
    },
    {
      header: "Ocupación actual",
      cell: (u) => (
        <div className="space-y-1"><Badge variant={getEstadoBadgeVariant(u.estadoOcupacion || u.estado)}>
          {EstadoUnidadLabels[u.estadoOcupacion || u.estado]}
        </Badge>{u.faltaRegistrarInquilino && <p className="text-xs text-amber-700 dark:text-amber-400">Falta registrar el inquilino</p>}
        {u.alquilerProgramado && <p className="text-xs text-muted-foreground">Alquiler programado desde {dateKey(u.alquilerProgramado.fechaInicio)}</p>}</div>
      ),
    },
    {
      header: "Inquilino actual",
      cell: u => u.alquilerVigente?.inquilino
        ? <span>{u.alquilerVigente.inquilino.nombres} {u.alquilerVigente.inquilino.apellidos}</span>
        : <span className="text-muted-foreground">Sin alquiler vigente</span>,
    },
    {
      header: "Parqueo",
      cell: (u) => u.tieneParqueo ? (
        <span className="text-sm">{u.numeroParqueo || "Sí"}</span>
      ) : (
        <span className="text-muted-foreground text-sm">No</span>
      ),
    },
    {
      header: "Baulera",
      cell: (u) => u.tieneBaulera ? (
        <span className="text-sm">{u.numeroBaulera || "Sí"}</span>
      ) : (
        <span className="text-muted-foreground text-sm">No</span>
      ),
    },
    {
      header: "Acciones",
      className: "text-right",
      cell: (u) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => onEdit(u)}
            title="Editar"
          >
            <Edit className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => handleDelete(u.id)}
            disabled={deletingId === u.id}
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
          <h2 className="text-2xl font-bold">Departamentos y unidades</h2>
          <p className="text-muted-foreground">
            Total de unidades: {unidades.length}
          </p>
        </div>
        <Button onClick={onCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nueva Unidad
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">La ocupación considera las fechas de ingreso y salida. Gestiona personas y períodos en <Link className="text-primary underline" href="/dashboard/admin/alquileres">Alquileres y ocupación</Link>.</p>

      <DataTable
        data={unidades}
        columns={columns}
        searchKey="numeroNombre"
        searchPlaceholder="Buscar por número o nombre de unidad..."
        emptyMessage={
          <div className="flex flex-col items-center py-8">
            <p className="text-muted-foreground mb-4">No se encontraron unidades.</p>
            {unidades.length === 0 && (
              <Button variant="link" onClick={onCreate}>
                Crear la primera unidad
              </Button>
            )}
          </div>
        }
      />
    </div>
  )
}

"use client"

import Link from "next/link"
import { BajaPropietario } from "./BajaPropietario"
import { Edit, Plus, Phone, MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { DataTable, type Column } from "@/components/ui/data-table"
import {
  type Propietario,
} from "@/types/propietario"
import { BloqueLabels, PisoLabels } from "@/types/unidad"

interface PropietarioListProps {
  propietarios: Propietario[]
  onEdit: (propietario: Propietario) => void
  onRefresh: () => void
  onCreate: () => void
  isLoading?: boolean
}

export function PropietarioList({
  propietarios,
  onEdit,

  onCreate,
  onRefresh,
  isLoading = false,
}: PropietarioListProps) {
  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="flex justify-center items-center h-32">
          <p className="text-muted-foreground">Cargando propietarios...</p>
        </div>
      </Card>
    )
  }

  const columns: Column<Propietario>[] = [
    {
      header: "Propietario",
      cell: (p) => (
        <p className="font-medium">
          {p.apellidos}, {p.nombres}
        </p>
      ),
    },
    {
      header: "Documento",
      accessorKey: "documentoIdentidad",
      className: "text-sm text-muted-foreground",
    },
    {
      header: "Estado",
      cell: (p) => (
        <Badge variant={p.activo ? "secondary" : "outline"}>{p.activo ? "Activo" : "De baja"}</Badge>
      ),
    },
    {
      header: "Teléfono",
      cell: (p) => (
        <div className="flex items-center gap-1 text-sm">
          {p.tieneWhatsapp ? (
            <MessageCircle className="h-4 w-4 text-green-500 shrink-0" />
          ) : (
            <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
          )}
          {p.telefono}
        </div>
      ),
    },
    {
      header: "Unidades",
      cell: (p) => (
        <div className="flex flex-wrap gap-1">
          {p.unidades.map((pu) => (
            <Badge key={pu.id} variant="secondary" className="text-xs">
              {pu.unidad
                ? `${pu.unidad.numeroNombre} (${BloqueLabels[pu.unidad.bloque as keyof typeof BloqueLabels]}, ${PisoLabels[pu.unidad.piso as keyof typeof PisoLabels]})`
                : pu.unidadId}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      header: "Acciones",
      className: "text-right",
      cell: (p) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => onEdit(p)}
            disabled={!p.activo}
            title="Editar"
          >
            <Edit className="h-4 w-4" />
          </Button>
          {p.activo && <BajaPropietario id={p.id} onDone={onRefresh} />}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Propietarios</h2>
          <p className="text-muted-foreground">
            Total registrados: {propietarios.length}
          </p>
        </div>
        <Button onClick={onCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nuevo Propietario
        </Button>
      </div>

      <Link className="text-primary underline" href="/dashboard/admin/historial-propiedad">Historial de propiedad y transferencias</Link>
      <DataTable 
        data={propietarios} 
        columns={columns} 
        searchKey={(p) => `${p.nombres} ${p.apellidos} ${p.documentoIdentidad}`} 
        searchPlaceholder="Buscar por nombre, apellido o CI..."
        emptyMessage={
          <div className="flex flex-col items-center py-8">
            <p className="text-muted-foreground mb-4">No se encontraron propietarios.</p>
            {propietarios.length === 0 && (
              <Button variant="link" onClick={onCreate}>
                Registrar el primer propietario
              </Button>
            )}
          </div>
        }
      />
    </div>
  )
}

"use client"

import { useState } from "react"
import { UnidadList } from "@/components/unidades/UnidadList"
import { UnidadForm } from "@/components/unidades/UnidadForm"
import { useUnidades } from "@/hooks/useUnidades"
import { type Unidad, type UnidadFormData } from "@/types/unidad"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export default function UnidadesPage() {
  const {
    unidades,
    isLoading,
    createUnidad,
    updateUnidad,
    deleteUnidad,
  } = useUnidades()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingUnidad, setEditingUnidad] = useState<Unidad | null>(null)

  const handleCreate = () => {
    setEditingUnidad(null)
    setDialogOpen(true)
  }

  const handleEdit = (unidad: Unidad) => {
    setEditingUnidad(unidad)
    setDialogOpen(true)
  }

  const handleSubmit = async (data: UnidadFormData) => {
    try {
      if (editingUnidad) {
        await updateUnidad({ id: editingUnidad.id, data })
      } else {
        await createUnidad(data)
      }
      setDialogOpen(false)
      setEditingUnidad(null)
    } catch (error) {
      console.error("Error al guardar unidad:", error)
      alert(error instanceof Error ? error.message : "Error al guardar la unidad")
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await deleteUnidad(id)
    } catch (error) {
      console.error("Error al eliminar unidad:", error)
      alert(
        error instanceof Error
          ? error.message
          : "Error al eliminar la unidad"
      )
    }
  }

  const handleCancel = () => {
    setDialogOpen(false)
    setEditingUnidad(null)
  }

  return (
    <div className="container mx-auto py-8 px-4">
      <UnidadList
        unidades={unidades}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onCreate={handleCreate}
        isLoading={isLoading}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingUnidad ? "Editar Unidad" : "Nueva Unidad"}
            </DialogTitle>
          </DialogHeader>
          <UnidadForm
            unidad={editingUnidad || undefined}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}

"use client"

import { useState, useEffect, useCallback } from "react"
import { AreaComunForm } from "./AreaComunForm"
import { AreaComunList } from "./AreaComunList"
import { type AreaComun } from "@/types/area-comun"
import { useToast } from "@/hooks/use-toast"

export function AreasComunesClient() {
  const [areas, setAreas] = useState<AreaComun[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingArea, setEditingArea] = useState<AreaComun | undefined>()
  const { toast } = useToast()

  const fetchAreas = useCallback(async () => {
    try {
      setIsLoading(true)
      const res = await fetch("/api/areas-comunes")
      if (!res.ok) throw new Error("Error al obtener áreas comunes")
      const data = await res.json()
      setAreas(data)
    } catch {
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudieron cargar las áreas comunes.",
      })
    } finally {
      setIsLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void fetchAreas()
  }, [fetchAreas])

  const handleCreate = () => {
    setEditingArea(undefined)
    setIsFormOpen(true)
  }

  const handleEdit = (area: AreaComun) => {
    setEditingArea(area)
    setIsFormOpen(true)
  }

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/areas-comunes/${id}`, {
        method: "DELETE",
      })
      if (!res.ok) throw new Error("Error al eliminar")
      
      setAreas(areas.filter(a => a.id !== id))
      toast({
        title: "Éxito",
        description: "Área común eliminada correctamente.",
      })
    } catch {
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo eliminar el área común.",
      })
    }
  }

  const handleFormSuccess = () => {
    setIsFormOpen(false)
    fetchAreas()
  }

  if (isFormOpen) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-bold">
          {editingArea ? "Editar Área Común" : "Nueva Área Común"}
        </h2>
        <AreaComunForm
          areaComun={editingArea}
          onSuccess={handleFormSuccess}
          onCancel={() => setIsFormOpen(false)}
        />
      </div>
    )
  }

  return (
    <AreaComunList
      areas={areas}
      onEdit={handleEdit}
      onDelete={handleDelete}
      onCreate={handleCreate}
      isLoading={isLoading}
    />
  )
}

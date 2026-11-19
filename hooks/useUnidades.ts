"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { type Unidad, type UnidadFormData } from "@/types/unidad"

export function useUnidades() {
  const queryClient = useQueryClient()

  // Obtener todas las unidades
  const {
    data: unidades = [],
    isLoading,
    error,
  } = useQuery<Unidad[]>({
    queryKey: ["unidades"],
    queryFn: async () => {
      const response = await fetch("/api/unidades")
      if (!response.ok) {
        throw new Error("Error al cargar las unidades")
      }
      return response.json()
    },
  })

  // Crear unidad
  const createMutation = useMutation({
    mutationFn: async (data: UnidadFormData) => {
      const response = await fetch("/api/unidades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Error al crear la unidad")
      }

      return response.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unidades"] })
    },
  })

  // Actualizar unidad
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UnidadFormData }) => {
      const response = await fetch(`/api/unidades/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Error al actualizar la unidad")
      }

      return response.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unidades"] })
    },
  })

  // Eliminar unidad
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/unidades/${id}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Error al eliminar la unidad")
      }

      return response.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unidades"] })
    },
  })

  return {
    unidades,
    isLoading,
    error,
    createUnidad: createMutation.mutateAsync,
    updateUnidad: updateMutation.mutateAsync,
    deleteUnidad: deleteMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  }
}

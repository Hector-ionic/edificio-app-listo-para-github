"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { type Reserva, type ReservaFormData, type AreaComun } from "@/types/reserva"

export function useReservas() {
  const queryClient = useQueryClient()

  // Obtener todas las reservas
  const {
    data: reservas = [],
    isLoading,
    error,
  } = useQuery<Reserva[]>({
    queryKey: ["reservas"],
    queryFn: async () => {
      const response = await fetch("/api/reservas")
      if (!response.ok) {
        throw new Error("Error al cargar las reservas")
      }
      return response.json()
    },
  })

  // Obtener áreas comunes
  const {
    data: areasComunes = [],
    isLoading: isLoadingAreas,
  } = useQuery<AreaComun[]>({
    queryKey: ["areasComunes"],
    queryFn: async () => {
      const response = await fetch("/api/areas-comunes")
      if (!response.ok) {
        throw new Error("Error al cargar las áreas comunes")
      }
      return response.json()
    },
  })

  // Crear reserva
  const createMutation = useMutation({
    mutationFn: async (data: ReservaFormData) => {
      const response = await fetch("/api/reservas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Error al crear la reserva")
      }

      return response.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reservas"] })
    },
  })

  // Actualizar reserva (estado, horas, etc)
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<ReservaFormData> }) => {
      const response = await fetch(`/api/reservas/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Error al actualizar la reserva")
      }

      return response.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reservas"] })
    },
  })

  // Eliminar reserva
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/reservas/${id}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Error al eliminar la reserva")
      }

      return response.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reservas"] })
    },
  })

  return {
    reservas,
    areasComunes,
    isLoading,
    isLoadingAreas,
    error,
    createReserva: createMutation.mutateAsync,
    updateReserva: updateMutation.mutateAsync,
    deleteReserva: deleteMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  }
}

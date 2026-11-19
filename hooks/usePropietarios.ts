"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  type Propietario,
  type PropietarioFormData,
} from "@/types/propietario";

export function usePropietarios() {
  const queryClient = useQueryClient();

  const {
    data: propietarios = [],
    isLoading,
    error,
    refetch,
  } = useQuery<Propietario[]>({
    queryKey: ["propietarios"],
    queryFn: async () => {
      const response = await fetch("/api/propietarios");
      if (!response.ok) throw new Error("Error al cargar los propietarios");
      return response.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: PropietarioFormData) => {
      const response = await fetch("/api/propietarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Error al crear el propietario");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["propietarios"] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: PropietarioFormData;
    }) => {
      const response = await fetch(`/api/propietarios/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Error al actualizar el propietario");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["propietarios"] });
    },
  });

  return {
    propietarios,
    isLoading,
    error,
    refetch,
    createPropietario: createMutation.mutateAsync,
    updatePropietario: updateMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
  };
}

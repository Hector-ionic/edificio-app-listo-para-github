"use client"

import { useQuery } from "@tanstack/react-query"

export interface DashboardResumen {
  totalUnidades: number
  totalPropietarios: number
  habitadas: number
  alquiladas: number
  desocupadas: number
  porcentajeOcupacion: number
  reservasPendientes: number
  visitantesHoy: number
  comunicadosActivos: number
}

export interface DashboardUltimaUnidad {
  id: string
  numeroNombre: string
  bloque: string
  piso: string
  tipoUnidad: string
  estado: string
  createdAt: string
}

export interface DashboardUltimoPropietario {
  id: string
  nombres: string
  apellidos: string
  telefono: string
  tieneWhatsapp: boolean
  createdAt: string
  unidades: {
    unidad: { numeroNombre: string; bloque: string } | null
  }[]
}

export interface DashboardData {
  resumen: DashboardResumen
  unidadesPorEstado: { estado: string; _count: { estado: number } }[]
  unidadesPorTipo: { tipoUnidad: string; _count: { tipoUnidad: number } }[]
  unidadesPorBloque: { bloque: string; _count: { bloque: number } }[]
  ultimasUnidades: DashboardUltimaUnidad[]
  ultimosPropietarios: DashboardUltimoPropietario[]
  visitantesPorDia: { fecha: string; cantidad: number }[]
}

export function useDashboard() {
  const {
    data,
    isLoading,
    error,
    refetch,
  } = useQuery<DashboardData>({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const response = await fetch("/api/dashboard")
      if (!response.ok) {
        throw new Error("Error al cargar las estadísticas del dashboard")
      }
      return response.json()
    },
    staleTime: 30 * 1000, // 30 segundos — datos frescos pero sin spamear
  })

  return {
    data,
    isLoading,
    error,
    refetch,
  }
}

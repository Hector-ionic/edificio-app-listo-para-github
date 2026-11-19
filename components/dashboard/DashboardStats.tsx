"use client";

import { useDashboard } from "@/hooks/useDashboard";
import { Building2, Users, Home, DoorClosed, AlertCircle } from "lucide-react";

export function DashboardStats() {
  const { data, isLoading, error } = useDashboard();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-destructive">
        <AlertCircle className="w-12 h-12 mb-4" />
        <p>Error al cargar las estadísticas</p>
      </div>
    );
  }

  const { resumen, ultimasUnidades, ultimosPropietarios } = data;

  return (
    <div className="space-y-6">
      {/* Tarjetas de Resumen */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Departamentos y unidades */}
        <div data-tone="info" className="metric-card p-5 rounded-2xl border">
          <div className="flex items-center justify-between pb-2">
            <h3 className="tracking-tight text-sm font-medium text-muted-foreground">
              Departamentos y unidades
            </h3>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </div>
          <div>
            <div className="text-2xl font-bold">{resumen.totalUnidades}</div>
            <p className="text-xs text-muted-foreground mt-1">En el edificio</p>
          </div>
        </div>

        {/* Total Propietarios */}
        <div className="metric-card p-5 rounded-2xl border">
          <div className="flex items-center justify-between pb-2">
            <h3 className="tracking-tight text-sm font-medium text-muted-foreground">
              Propietarios
            </h3>
            <Users className="h-4 w-4 text-muted-foreground" />
          </div>
          <div>
            <div className="text-2xl font-bold">
              {resumen.totalPropietarios}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Registrados</p>
          </div>
        </div>

        {/* Ocupación */}
        <div
          data-tone="positive"
          className="metric-card p-5 rounded-2xl border"
        >
          <div className="flex items-center justify-between pb-2">
            <h3 className="tracking-tight text-sm font-medium text-muted-foreground">
              Ocupación
            </h3>
            <Home className="h-4 w-4 text-muted-foreground" />
          </div>
          <div>
            <div className="text-2xl font-bold">
              {resumen.porcentajeOcupacion}%
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {resumen.habitadas + resumen.alquiladas} unidades ocupadas
            </p>
          </div>
        </div>

        {/* Desocupadas */}
        <div data-tone="warning" className="metric-card p-5 rounded-2xl border">
          <div className="flex items-center justify-between pb-2">
            <h3 className="tracking-tight text-sm font-medium text-muted-foreground">
              Desocupadas
            </h3>
            <DoorClosed className="h-4 w-4 text-muted-foreground" />
          </div>
          <div>
            <div className="text-2xl font-bold">{resumen.desocupadas}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Unidades disponibles
            </p>
          </div>
        </div>
      </div>

      {/* Tarjetas Secundarias */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Reservas pendientes */}
        <div data-tone="warning" className="metric-card p-5 rounded-2xl border">
          <div className="flex items-center justify-between pb-2">
            <h3 className="tracking-tight text-sm font-medium text-muted-foreground">
              Reservas pendientes
            </h3>
            <AlertCircle className="h-4 w-4 text-amber-500" />
          </div>
          <div>
            <div className="text-2xl font-bold">
              {resumen.reservasPendientes}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Por aprobar</p>
          </div>
        </div>

        {/* Visitantes Hoy */}
        <div data-tone="info" className="metric-card p-5 rounded-2xl border">
          <div className="flex items-center justify-between pb-2">
            <h3 className="tracking-tight text-sm font-medium text-muted-foreground">
              Visitas programadas
            </h3>
            <Users className="h-4 w-4 text-blue-500" />
          </div>
          <div>
            <div className="text-2xl font-bold">{resumen.visitantesHoy}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Para el día de hoy
            </p>
          </div>
        </div>

        {/* Comunicados activos */}
        <div
          data-tone="positive"
          className="metric-card p-5 rounded-2xl border"
        >
          <div className="flex items-center justify-between pb-2">
            <h3 className="tracking-tight text-sm font-medium text-muted-foreground">
              Comunicados activos
            </h3>
            <AlertCircle className="h-4 w-4 text-green-500" />
          </div>
          <div>
            <div className="text-2xl font-bold">
              {resumen.comunicadosActivos}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Visibles a los residentes
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card border rounded-2xl shadow-sm">
          <div className="p-6 border-b border-border/70 rounded-t-2xl bg-secondary/40">
            <h3 className="font-semibold leading-none tracking-tight">
              Últimas unidades
            </h3>
            <p className="text-sm text-muted-foreground mt-1">
              Recientemente agregadas
            </p>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              {ultimasUnidades.map((unidad) => (
                <div
                  key={unidad.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/25 p-3"
                >
                  <div>
                    <p className="text-sm font-medium leading-none">
                      {unidad.numeroNombre} - Bloque {unidad.bloque}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {unidad.tipoUnidad} · Piso {unidad.piso}
                    </p>
                  </div>
                  <div className="text-sm">
                    {new Date(unidad.createdAt).toLocaleDateString()}
                  </div>
                </div>
              ))}
              {ultimasUnidades.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No hay unidades registradas
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Últimos propietarios */}
        <div className="bg-card border rounded-2xl shadow-sm">
          <div className="p-6 border-b border-border/70 rounded-t-2xl bg-secondary/40">
            <h3 className="font-semibold leading-none tracking-tight">
              Nuevos propietarios
            </h3>
            <p className="text-sm text-muted-foreground mt-1">
              Registros recientes
            </p>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              {ultimosPropietarios.map((prop) => (
                <div
                  key={prop.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/25 p-3"
                >
                  <div>
                    <p className="text-sm font-medium leading-none">
                      {prop.nombres} {prop.apellidos}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {prop.unidades.length > 0
                        ? prop.unidades
                            .map((u) => `${u.unidad?.numeroNombre}`)
                            .join(", ")
                        : "Sin unidades"}
                    </p>
                  </div>
                  <div className="text-sm">
                    {new Date(prop.createdAt).toLocaleDateString()}
                  </div>
                </div>
              ))}
              {ultimosPropietarios.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No hay propietarios registrados
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

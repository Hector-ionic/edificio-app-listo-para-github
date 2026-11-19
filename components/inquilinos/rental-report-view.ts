export type RentalReportItem = {
  id: string;
  unidadId: string;
  inquilinoId?: string;
  unidad: { id: string; numeroNombre: string };
  inquilino: { id: string; nombres: string; apellidos: string };
  copropietarios: { id: string; nombres: string; apellidos: string }[];
  fechaInicio: string;
  fechaFin: string | null;
  estado: "VIGENTE" | "PROGRAMADO" | "FINALIZADO";
  duracionDias: number | null;
  duracionTranscurridaDias: number;
  cantidadHabitantes: number;
  responsableExpensas: "PROPIETARIO" | "INQUILINO" | "COMPARTIDO";
  acuerdoExpensas: string | null;
};

export type RentalReport = {
  fechaCorte: string;
  resumen: {
    totalAlquileres: number;
    vigentes: number;
    programados: number;
    finalizados: number;
    unidades: number;
    copropietarios: number;
  };
  alquileres: RentalReportItem[];
  opciones: {
    unidades: { id: string; numeroNombre: string }[];
    copropietarios: { id: string; nombres: string; apellidos: string }[];
  };
};

export type RentalReportFilters = {
  busqueda: string;
  estado: string;
  unidadId: string;
  copropietarioId: string;
  fechaDesde: string;
  fechaHasta: string;
};
export const emptyRentalFilters: RentalReportFilters = {
  busqueda: "",
  estado: "",
  unidadId: "",
  copropietarioId: "",
  fechaDesde: "",
  fechaHasta: "",
};
export const rentalStatusLabels = {
  VIGENTE: "Vigente",
  PROGRAMADO: "Programado",
  FINALIZADO: "Finalizado",
};

export function rentalReportQuery(filters: RentalReportFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters))
    if (value.trim()) params.set(key, value.trim());
  return params.toString();
}

export function rentalDurationLabel(days: number | null): string {
  if (days === null || !Number.isFinite(days) || days < 0)
    return "Sin fecha de fin";
  const count = Math.floor(days);
  return `${count} ${count === 1 ? "día" : "días"}`;
}

export function rentalElapsedLabel(days: number): string {
  const count = Number.isFinite(days) ? Math.max(0, Math.floor(days)) : 0;
  return `${count} ${count === 1 ? "día transcurrido" : "días transcurridos"}`;
}

export function rentalDateLabel(value: string | null): string {
  if (!value) return "Sin fecha de fin";
  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

export async function loadRentalReport(
  query = "",
  signal?: AbortSignal,
): Promise<RentalReport> {
  const response = await fetch(
    `/api/reportes/alquileres${query ? `?${query}` : ""}`,
    { signal, cache: "no-store" },
  );
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.error || "No se pudo cargar el reporte de alquileres");
  return data;
}

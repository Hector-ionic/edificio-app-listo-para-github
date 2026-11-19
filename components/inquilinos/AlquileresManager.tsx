"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DataTable, type Column } from "@/components/ui/data-table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlquilerSchema,
  AlquilerUpdateSchema,
  ResponsableLabels,
} from "@/types/inquilino";
import { dateKey, todayInBolivia } from "@/lib/dates";
import { rentalContains } from "@/lib/rental-period";
import { Plus, HousePlus, Pencil } from "lucide-react";
import { rentalDurationLabel } from "./rental-report-view";

export type Rental = {
  id: string;
  unidadId: string;
  inquilinoId: string;
  fechaInicio: string;
  fechaFin: string | null;
  cantidadHabitantes: number;
  responsableExpensas: keyof typeof ResponsableLabels;
  acuerdoExpensas: string | null;
  unidad: { numeroNombre: string };
  inquilino: { nombres: string; apellidos: string };
  duracionDias?: number | null;
};
type Tenant = {
  id: string;
  nombres: string;
  apellidos: string;
  activo: boolean;
};
type Unit = { id: string; numeroNombre: string; tipoUnidad: string };
async function load<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.error || "No se pudo cargar el registro");
  return data;
}

export function AlquileresManager() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false),
    [selected, setSelected] = useState<Rental | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [unitFilter, setUnitFilter] = useState("");
  const rentals = useQuery<Rental[]>({
    queryKey: ["alquileres"],
    queryFn: () => load("/api/alquileres"),
  });
  const tenants = useQuery<Tenant[]>({
    queryKey: ["inquilinos"],
    queryFn: () => load("/api/inquilinos"),
  });
  const units = useQuery<Unit[]>({
    queryKey: ["unidades-alquiler"],
    queryFn: () => load("/api/unidades"),
  });
  const columns: Column<Rental>[] = [
    {
      header: "Departamento",
      cell: (r) => <span className="font-medium">{r.unidad.numeroNombre}</span>,
    },
    {
      header: "Inquilino",
      cell: (r) => `${r.inquilino.apellidos}, ${r.inquilino.nombres}`,
    },
    { header: "Ingreso", cell: (r) => dateKey(r.fechaInicio) },
    {
      header: "Salida",
      cell: (r) => (r.fechaFin ? dateKey(r.fechaFin) : "Sin fecha de salida"),
    },
    {
      header: "Duración",
      cell: (r) =>
        rentalDurationLabel(
          r.duracionDias ??
            (r.fechaFin
              ? Math.round(
                  (new Date(`${dateKey(r.fechaFin)}T00:00:00Z`).getTime() -
                    new Date(`${dateKey(r.fechaInicio)}T00:00:00Z`).getTime()) /
                    86400000,
                )
              : null),
        ),
    },
    {
      header: "Ocupación",
      cell: (r) =>
        rentalContains(r, todayInBolivia()) ? (
          <span className="text-emerald-700 dark:text-emerald-400">
            Vigente
          </span>
        ) : dateKey(r.fechaInicio) > todayInBolivia() ? (
          "Programada"
        ) : (
          "Finalizada"
        ),
    },
    {
      header: "Expensas según acuerdo",
      cell: (r) => ResponsableLabels[r.responsableExpensas],
    },
    {
      header: "Acciones",
      cell: (r) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setSelected(r);
            setOpen(true);
          }}
        >
          <Pencil className="h-4 w-4" />
          Editar / registrar salida
        </Button>
      ),
    },
  ];
  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap justify-between items-start gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <HousePlus className="text-primary" />
            Alquileres y ocupación
          </h1>
          <p className="mt-1 text-muted-foreground">
            Historial de ingreso y salida de inquilinos por departamento.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href="/dashboard/admin/reportes-alquileres">
              Reporte y exportaciones
            </Link>
          </Button>
          <Button
            onClick={() => {
              setSelected(null);
              setOpen(true);
            }}
            disabled={
              tenants.isPending ||
              units.isPending ||
              !!tenants.error ||
              !!units.error
            }
          >
            <Plus className="h-4 w-4" />
            Asignar departamento
          </Button>
        </div>
      </div>
      <div className="rounded-xl border bg-accent/40 p-4 text-sm space-y-2">
        <p>
          La fecha de salida termina el acceso desde ese día. Puede comenzar
          otro alquiler en esa misma fecha, sin superponer ocupantes.
        </p>
        <p>
          El responsable de expensas se registra según el acuerdo comunicado a
          administración. Este registro no modifica la propiedad ni determina
          una obligación legal.
        </p>
      </div>
      {(rentals.error || tenants.error || units.error) && (
        <p role="alert" className="text-destructive">
          {(rentals.error || tenants.error || units.error)?.message}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="rental-status-filter">Estado del alquiler</Label>
          <select
            id="rental-status-filter"
            className="min-h-10 w-full rounded-md border bg-background px-3 text-sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">Todos</option>
            <option value="VIGENTE">Vigentes</option>
            <option value="PROGRAMADO">Programados</option>
            <option value="FINALIZADO">Finalizados</option>
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="rental-unit-filter">Departamento</Label>
          <select
            id="rental-unit-filter"
            className="min-h-10 w-full rounded-md border bg-background px-3 text-sm"
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
          >
            <option value="">Todos los departamentos</option>
            {units.data
              ?.filter((u) => u.tipoUnidad !== "AREA_COMUN")
              .map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.numeroNombre}
                </option>
              ))}
          </select>
        </div>
      </div>
      {rentals.isPending ? (
        <p role="status">Cargando alquileres…</p>
      ) : (
        !rentals.error && (
          <DataTable
            data={(rentals.data || []).filter(
              (r) =>
                (!unitFilter || r.unidadId === unitFilter) &&
                (!statusFilter ||
                  (rentalContains(r, todayInBolivia())
                    ? "VIGENTE"
                    : dateKey(r.fechaInicio) > todayInBolivia()
                      ? "PROGRAMADO"
                      : "FINALIZADO") === statusFilter),
            )}
            columns={columns}
            searchKey={(r) =>
              `${r.unidad.numeroNombre} ${r.inquilino.nombres} ${r.inquilino.apellidos}`
            }
            searchPlaceholder="Buscar por departamento o inquilino"
            emptyMessage="No hay alquileres que coincidan con la consulta."
          />
        )
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {selected
                ? "Actualizar alquiler y fecha de salida"
                : "Registrar alquiler"}
            </DialogTitle>
          </DialogHeader>
          <RentalForm
            key={selected?.id || "nuevo"}
            rental={selected}
            tenants={(tenants.data || []).filter((t) => t.activo)}
            units={(units.data || []).filter(
              (u) => u.tipoUnidad !== "AREA_COMUN",
            )}
            onSaved={async () => {
              setOpen(false);
              await Promise.all([
                rentals.refetch(),
                tenants.refetch(),
                units.refetch(),
                queryClient.invalidateQueries({
                  queryKey: ["reportes-alquileres"],
                }),
              ]);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function RentalForm({
  rental,
  tenants,
  units,
  onSaved,
}: {
  rental: Rental | null;
  tenants: Tenant[];
  units: Unit[];
  onSaved: () => Promise<void>;
}) {
  const [error, setError] = useState(""),
    [saving, setSaving] = useState(false);
  const selectClass =
    "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm";
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setError("");
        const form = new FormData(e.currentTarget);
        const values = {
          fechaFin: form.get("fechaFin") || null,
          cantidadHabitantes: Number(form.get("cantidadHabitantes")),
          responsableExpensas: form.get("responsableExpensas"),
          acuerdoExpensas: form.get("acuerdoExpensas") || "",
        };
        try {
          if (
            rental &&
            values.fechaFin &&
            String(values.fechaFin) <= dateKey(rental.fechaInicio)
          )
            throw new Error("La salida debe ser posterior al ingreso");
          const result = rental
            ? AlquilerUpdateSchema.safeParse(values)
            : AlquilerSchema.safeParse({
                ...values,
                unidadId: form.get("unidadId"),
                inquilinoId: form.get("inquilinoId"),
                fechaInicio: form.get("fechaInicio"),
              });
          if (!result.success) throw new Error(result.error.issues[0].message);
          const response = await fetch(
            rental ? `/api/alquileres/${rental.id}` : "/api/alquileres",
            {
              method: rental ? "PATCH" : "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(result.data),
            },
          );
          const data = await response.json();
          if (!response.ok)
            throw new Error(data.error || "No se pudo guardar el alquiler");
          await onSaved();
        } catch (reason) {
          setError(
            reason instanceof Error ? reason.message : "No se pudo guardar",
          );
        } finally {
          setSaving(false);
        }
      }}
    >
      {rental ? (
        <p className="rounded-lg bg-muted p-3 text-sm">
          {rental.unidad.numeroNombre} · {rental.inquilino.nombres}{" "}
          {rental.inquilino.apellidos}
          <br />
          Ingreso: {dateKey(rental.fechaInicio)}. Este registro se conserva en
          el historial.
        </p>
      ) : (
        <>
          <div className="space-y-2">
            <Label htmlFor="rental-unit">Departamento</Label>
            <select
              id="rental-unit"
              name="unidadId"
              className={selectClass}
              defaultValue=""
              required
            >
              <option value="" disabled>
                Selecciona el departamento
              </option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.numeroNombre}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="rental-tenant">Inquilino</Label>
            <select
              id="rental-tenant"
              name="inquilinoId"
              className={selectClass}
              defaultValue=""
              required
            >
              <option value="" disabled>
                Selecciona el inquilino
              </option>
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.apellidos}, {t.nombres}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="rental-start">Fecha de ingreso</Label>
            <Input
              id="rental-start"
              name="fechaInicio"
              type="date"
              required
              defaultValue={todayInBolivia()}
            />
          </div>
        </>
      )}
      <div className="space-y-2">
        <Label htmlFor="rental-end">
          Fecha de salida (el acceso termina ese día)
        </Label>
        <Input
          id="rental-end"
          name="fechaFin"
          type="date"
          defaultValue={rental?.fechaFin ? dateKey(rental.fechaFin) : ""}
        />
        <p className="text-xs text-muted-foreground">
          Déjala vacía mientras no se conozca la fecha de salida.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="rental-count">Cantidad de habitantes</Label>
        <Input
          id="rental-count"
          name="cantidadHabitantes"
          type="number"
          min={1}
          max={30}
          required
          defaultValue={rental?.cantidadHabitantes || 1}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="rental-responsibility">
          Responsable de expensas según acuerdo
        </Label>
        <select
          id="rental-responsibility"
          name="responsableExpensas"
          className={selectClass}
          defaultValue={rental?.responsableExpensas || ""}
          required
        >
          <option value="" disabled>
            Selecciona el acuerdo informado
          </option>
          {Object.entries(ResponsableLabels).map(([key, value]) => (
            <option key={key} value={key}>
              {value}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="rental-agreement">Detalle del acuerdo (opcional)</Label>
        <textarea
          id="rental-agreement"
          name="acuerdoExpensas"
          maxLength={2000}
          defaultValue={rental?.acuerdoExpensas || ""}
          className="min-h-20 w-full rounded-md border border-input p-3 text-sm bg-background"
          placeholder="Indica qué conceptos corresponde informar a cada parte, según el acuerdo."
        />
      </div>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <Button disabled={saving} type="submit">
        {saving ? "Guardando…" : "Guardar alquiler"}
      </Button>
    </form>
  );
}

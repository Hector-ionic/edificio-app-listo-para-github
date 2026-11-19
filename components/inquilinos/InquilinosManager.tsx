"use client";

import { useState } from "react";
import Link from "next/link";
import { BajaPropietario } from "@/components/propietarios/BajaPropietario";
import { useQuery } from "@tanstack/react-query";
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
import { InquilinoSchema } from "@/types/inquilino";
import { Plus, Pencil, UsersRound, KeyRound } from "lucide-react";

type Tenant = {
  id: string;
  nombres: string;
  apellidos: string;
  documentoIdentidad: string;
  telefono: string;
  email: string | null;
  activo: boolean;
  alquileres: { unidad: { numeroNombre: string } }[];
};

export function InquilinosManager() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Tenant | null>(null);
  const [initialPassword, setInitialPassword] = useState<string | null>(null);
  const [accessFilter, setAccessFilter] = useState("");
  const [occupancyFilter, setOccupancyFilter] = useState("");
  const query = useQuery<Tenant[]>({
    queryKey: ["inquilinos"],
    queryFn: async () => {
      const response = await fetch("/api/inquilinos");
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "No se pudieron cargar los inquilinos");
      return data;
    },
  });
  const columns: Column<Tenant>[] = [
    {
      header: "Inquilino",
      cell: (t) => (
        <div>
          <p className="font-medium">
            {t.apellidos}, {t.nombres}
          </p>
          <p className="text-xs text-muted-foreground">
            CI: {t.documentoIdentidad}
          </p>
        </div>
      ),
    },
    {
      header: "Contacto",
      cell: (t) => (
        <div>
          {t.telefono}
          <p className="text-xs text-muted-foreground">
            {t.email || "Sin correo registrado"}
          </p>
        </div>
      ),
    },
    {
      header: "Departamento actual",
      cell: (t) =>
        t.alquileres.map((a) => a.unidad.numeroNombre).join(", ") ||
        "Sin alquiler vigente",
    },
    {
      header: "Acceso",
      cell: (t) => (
        <span
          className={
            t.activo
              ? "text-emerald-700 dark:text-emerald-400"
              : "text-muted-foreground"
          }
        >
          {t.activo ? "Cuenta activa" : "Cuenta inactiva"}
        </span>
      ),
    },
    {
      header: "Acciones",
      cell: (t) => (
        <div className="flex flex-wrap gap-2"><Button
          variant="outline"
          size="sm"
          onClick={() => {
            setSelected(t);
            setOpen(true);
          }}
        >
          <Pencil className="h-4 w-4" />
          Editar
        </Button>{t.activo && <BajaPropietario tipo="inquilinos" id={t.id} onDone={() => void query.refetch()} />}</div>
      ),
    },
  ];
  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <UsersRound className="text-primary" />
            Inquilinos
          </h1>
          <p className="text-muted-foreground mt-1">
            Personas que alquilan un departamento. La propiedad se conserva en
            el registro de propietarios.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href="/dashboard/admin/reportes-alquileres">
              Consultar reporte de alquileres
            </Link>
          </Button>
          <Button
            onClick={() => {
              setSelected(null);
              setOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Registrar inquilino
          </Button>
        </div>
      </div>
      <p className="rounded-xl border bg-accent/40 p-4 text-sm">
        Después de registrar a la persona, asigna su departamento y fechas en{" "}
        <Link
          href="/dashboard/admin/alquileres"
          className="text-primary underline"
        >
          Alquileres y ocupación
        </Link>
        . El acceso a expensas, reservas y visitas requiere un alquiler vigente.
      </p>
      {initialPassword && (
        <div className="rounded-xl border border-amber-400 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-2">
          <p className="font-semibold flex items-center gap-2">
            <KeyRound className="h-4 w-4" />
            Contraseña inicial generada
          </p>
          <p className="text-sm">
            Entrega esta contraseña al inquilino de forma privada. Solo se
            muestra al registrar su cuenta.
          </p>
          <code className="block break-all">{initialPassword}</code>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setInitialPassword(null)}
          >
            Ocultar contraseña
          </Button>
        </div>
      )}
      {query.error && (
        <p role="alert" className="text-destructive">
          {query.error.message}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="tenant-access-filter">Estado de la cuenta</Label>
          <select
            id="tenant-access-filter"
            className="min-h-10 w-full rounded-md border bg-background px-3 text-sm"
            value={accessFilter}
            onChange={(e) => setAccessFilter(e.target.value)}
          >
            <option value="">Todas las cuentas</option>
            <option value="activa">Activas</option>
            <option value="inactiva">Inactivas</option>
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="tenant-occupancy-filter">Ocupación actual</Label>
          <select
            id="tenant-occupancy-filter"
            className="min-h-10 w-full rounded-md border bg-background px-3 text-sm"
            value={occupancyFilter}
            onChange={(e) => setOccupancyFilter(e.target.value)}
          >
            <option value="">Todos los inquilinos</option>
            <option value="vigente">Con alquiler vigente</option>
            <option value="sin-alquiler">Sin alquiler vigente</option>
          </select>
        </div>
      </div>
      {query.isPending ? (
        <p role="status">Cargando inquilinos…</p>
      ) : (
        !query.error && (
          <DataTable
            data={(query.data || []).filter(
              (tenant) =>
                (!accessFilter ||
                  (tenant.activo ? "activa" : "inactiva") === accessFilter) &&
                (!occupancyFilter ||
                  (tenant.alquileres.length ? "vigente" : "sin-alquiler") ===
                    occupancyFilter),
            )}
            columns={columns}
            searchKey={(t) =>
              `${t.nombres} ${t.apellidos} ${t.documentoIdentidad} ${t.telefono} ${t.email || ""} ${t.alquileres.map((a) => a.unidad.numeroNombre).join(" ")}`
            }
            searchPlaceholder="Buscar por nombre, CI, contacto o departamento"
            emptyMessage="No hay inquilinos que coincidan con la consulta."
          />
        )
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {selected ? "Editar inquilino" : "Registrar inquilino"}
            </DialogTitle>
          </DialogHeader>
          <TenantForm
            key={selected?.id || "nuevo"}
            tenant={selected}
            onSaved={async (password) => {
              setInitialPassword(password);
              setOpen(false);
              await query.refetch();
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TenantForm({
  tenant,
  onSaved,
}: {
  tenant: Tenant | null;
  onSaved: (password: string | null) => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        setSaving(true);
        const form = new FormData(e.currentTarget);
        const values = {
          nombres: form.get("nombres"),
          apellidos: form.get("apellidos"),
          documentoIdentidad: form.get("documentoIdentidad"),
          telefono: form.get("telefono"),
          email: form.get("email"),
          activo: form.get("activo") === "on",
          ...(form.get("password") ? { password: form.get("password") } : {}),
        };
        try {
          const parsed = InquilinoSchema.safeParse(values);
          if (!parsed.success) throw new Error(parsed.error.issues[0].message);
          const response = await fetch(
            tenant ? `/api/inquilinos/${tenant.id}` : "/api/inquilinos",
            {
              method: tenant ? "PATCH" : "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(parsed.data),
            },
          );
          const data = await response.json();
          if (!response.ok)
            throw new Error(data.error || "No se pudo guardar el inquilino");
          await onSaved(data.passwordInicial || null);
        } catch (reason) {
          setError(
            reason instanceof Error ? reason.message : "No se pudo guardar",
          );
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {(
          [
            ["nombres", "Nombres"],
            ["apellidos", "Apellidos"],
            ["documentoIdentidad", "Documento de identidad (CI)"],
            ["telefono", "Teléfono"],
            ["email", "Correo electrónico (opcional)"],
          ] as const
        ).map(([name, label]) => (
          <div key={name} className="space-y-2">
            <Label htmlFor={`tenant-${name}`}>{label}</Label>
            <Input
              id={`tenant-${name}`}
              name={name}
              type={name === "email" ? "email" : "text"}
              required={name !== "email"}
              defaultValue={tenant?.[name] || ""}
            />
          </div>
        ))}
      </div>
      <div className="space-y-2">
        <Label htmlFor="tenant-password">
          {tenant
            ? "Nueva contraseña (opcional)"
            : "Contraseña inicial (opcional)"}
        </Label>
        <Input
          id="tenant-password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={10}
          maxLength={72}
        />
        <p className="text-xs text-muted-foreground">
          {tenant
            ? "Déjala vacía para conservar la contraseña."
            : "Déjala vacía para generar una contraseña segura. Puede ingresar con su correo o CI."}
        </p>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          name="activo"
          type="checkbox"
          defaultChecked={tenant?.activo ?? true}
        />
        Cuenta activa
      </label>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <Button disabled={saving} type="submit">
        {saving ? "Guardando…" : "Guardar inquilino"}
      </Button>
    </form>
  );
}

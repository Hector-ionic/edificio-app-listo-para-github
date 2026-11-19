"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  InquilinoSchema,
  AlquilerSchema,
  ResponsableLabels,
} from "@/types/inquilino";
import { todayInBolivia } from "@/lib/dates";
import { ReportesAlquileres } from "./ReportesAlquileres";
import { BajaPropietario } from "@/components/propietarios/BajaPropietario";
import { RentalForm, type Rental } from "./AlquileresManager";
import { loadRentalReport, type RentalReportItem } from "./rental-report-view";

export function AlquileresPropietario() {
  const queryClient = useQueryClient();
  const options = useQuery({
    queryKey: ["reportes-alquileres", "propietario", ""],
    queryFn: ({ signal }) => loadRentalReport("", signal),
  });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<RentalReportItem | null>(null);
  const [savedMessage, setSavedMessage] = useState("");
  const [createdAccess, setCreatedAccess] = useState<{
    password: string;
    login: string;
  } | null>(null);
  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["reportes-alquileres"] });
  }
  return (
    <div className="space-y-6 p-4 sm:p-6">
      {savedMessage && (
        <p
          role="status"
          className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm"
        >
          {savedMessage}
        </p>
      )}
      {createdAccess && (
        <div
          role="status"
          className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4"
        >
          <p className="flex items-center gap-2 font-semibold">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            Acceso del inquilino registrado
          </p>
          <p className="text-sm">
            Entrega estos datos al inquilino de forma privada. La contraseña
            generada se muestra una sola vez.
          </p>
          <p className="text-sm">
            Correo o CI para ingresar: <strong>{createdAccess.login}</strong>
          </p>
          <code className="block break-all rounded-md bg-background p-3">
            {createdAccess.password}
          </code>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCreatedAccess(null)}
          >
            Ocultar contraseña
          </Button>
        </div>
      )}
      <ReportesAlquileres
        role="propietario"
        title="Alquileres e inquilinos"
        toolbar={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <Link href="/dashboard/propietario/reportes-alquileres">
                Abrir reporte
              </Link>
            </Button>
            <Button
              disabled={
                options.isPending ||
                !!options.error ||
                !options.data?.opciones.unidades.length
              }
              onClick={() => {
                setCreatedAccess(null);
                setSavedMessage("");
                setOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Registrar mi inquilino
            </Button>
          </div>
        }
        onEdit={setEditing}
        rowActions={rental => rental.estado === "VIGENTE" ? <BajaPropietario tipo="inquilinos" id={rental.inquilino.id} onDone={() => void refresh()} /> : null}
      />
      {options.data && !options.data.opciones.unidades.length && (
        <p className="rounded-xl border p-4 text-sm">
          No tienes departamentos residenciales vinculados. Solicita a
          administración que revise tu asignación antes de registrar un
          inquilino.
        </p>
      )}
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!value) setOpen(false);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Registrar mi inquilino y su alquiler</DialogTitle>
            <DialogDescription>
              Completa la persona, tu departamento y las fechas en un solo
              registro.
            </DialogDescription>
          </DialogHeader>
          {open && (
            <OwnerTenantForm
              units={options.data?.opciones.unidades || []}
              onSaved={async (password, login) => {
                setCreatedAccess(password ? { password, login } : null);
                setSavedMessage(
                  "El inquilino y su alquiler quedaron registrados.",
                );
                setOpen(false);
                await refresh();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!editing}
        onOpenChange={(value) => {
          if (!value) setEditing(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Actualizar alquiler y fecha de salida</DialogTitle>
            <DialogDescription>
              Actualiza la ocupación de tu departamento. El registro permanece
              en el historial.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <RentalForm
              key={editing.id}
              rental={
                { ...editing, inquilinoId: editing.inquilino.id } as Rental
              }
              units={[]}
              tenants={[]}
              onSaved={async () => {
                setEditing(null);
                setSavedMessage("El alquiler quedó actualizado.");
                await refresh();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function OwnerTenantForm({
  units,
  onSaved,
}: {
  units: { id: string; numeroNombre: string }[];
  onSaved: (password: string | null, login: string) => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [start, setStart] = useState(todayInBolivia());
  const selectClass =
    "min-h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring";
  return (
    <form
      className="space-y-5"
      onSubmit={async (event) => {
        event.preventDefault();
        setError("");
        setSaving(true);
        const form = new FormData(event.currentTarget);
        try {
          const tenant = InquilinoSchema.safeParse({
            nombres: form.get("nombres"),
            apellidos: form.get("apellidos"),
            documentoIdentidad: form.get("documentoIdentidad"),
            telefono: form.get("telefono"),
            email: form.get("email"),
            ...(form.get("password") ? { password: form.get("password") } : {}),
          });
          if (!tenant.success) throw new Error(tenant.error.issues[0].message);
          const rental = AlquilerSchema.safeParse({
            unidadId: form.get("unidadId"),
            inquilinoId: "nuevo-inquilino",
            fechaInicio: form.get("fechaInicio"),
            fechaFin: form.get("fechaFin") || null,
            cantidadHabitantes: form.get("cantidadHabitantes"),
            responsableExpensas: form.get("responsableExpensas"),
            acuerdoExpensas: form.get("acuerdoExpensas") || "",
          });
          if (!rental.success) throw new Error(rental.error.issues[0].message);
          const person = {
            nombres: tenant.data.nombres,
            apellidos: tenant.data.apellidos,
            documentoIdentidad: tenant.data.documentoIdentidad,
            telefono: tenant.data.telefono,
            email: tenant.data.email,
            password: tenant.data.password,
          };
          const contract = {
            unidadId: rental.data.unidadId,
            fechaInicio: rental.data.fechaInicio,
            fechaFin: rental.data.fechaFin,
            cantidadHabitantes: rental.data.cantidadHabitantes,
            responsableExpensas: rental.data.responsableExpensas,
            acuerdoExpensas: rental.data.acuerdoExpensas,
          };
          const response = await fetch("/api/propietario/inquilinos", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...person, ...contract }),
          });
          const data = await response.json();
          if (!response.ok)
            throw new Error(
              data.error || "No se pudo registrar el inquilino y el alquiler",
            );
          await onSaved(
            data.passwordInicial || null,
            person.email || person.documentoIdentidad,
          );
        } catch (reason) {
          setError(
            reason instanceof Error
              ? reason.message
              : "No se pudo completar el registro",
          );
        } finally {
          setSaving(false);
        }
      }}
    >
      <fieldset disabled={saving} className="space-y-4">
        <legend className="mb-3 font-semibold">Datos del inquilino</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {(
            [
              ["nombres", "Nombres", "text", "given-name", 100],
              ["apellidos", "Apellidos", "text", "family-name", 100],
              [
                "documentoIdentidad",
                "Documento de identidad (CI)",
                "text",
                "off",
                40,
              ],
              ["telefono", "Teléfono", "tel", "tel", 40],
              ["email", "Correo electrónico (opcional)", "email", "email", 254],
            ] as const
          ).map(([name, label, type, autoComplete, maxLength]) => (
            <div key={name} className="space-y-2">
              <Label htmlFor={`owner-tenant-${name}`}>{label}</Label>
              <Input
                id={`owner-tenant-${name}`}
                name={name}
                type={type}
                autoComplete={autoComplete}
                maxLength={maxLength}
                required={name !== "email"}
              />
            </div>
          ))}
          <div className="space-y-2">
            <Label htmlFor="owner-tenant-password">
              Contraseña inicial (opcional)
            </Label>
            <Input
              id="owner-tenant-password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={10}
              maxLength={72}
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Sin contraseña indicada, se generará una para entregar al inquilino.
          Podrá ingresar con su correo o CI. Si la persona ya está registrada,
          solicita a administración que vincule su cuenta existente.
        </p>
      </fieldset>
      <fieldset disabled={saving} className="space-y-4">
        <legend className="mb-3 font-semibold">
          Departamento y período de alquiler
        </legend>
        <div className="space-y-2">
          <Label htmlFor="owner-rental-unit">Mi departamento</Label>
          <select
            id="owner-rental-unit"
            name="unidadId"
            className={selectClass}
            defaultValue=""
            required
          >
            <option value="" disabled>
              Selecciona tu departamento
            </option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.numeroNombre}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="owner-rental-start">Fecha de inicio</Label>
            <Input
              id="owner-rental-start"
              name="fechaInicio"
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="owner-rental-end">Fecha de fin (opcional)</Label>
            <Input
              id="owner-rental-end"
              name="fechaFin"
              type="date"
              min={start}
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          La fecha de fin termina el acceso desde ese día. Déjala vacía si aún
          no se conoce.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="owner-rental-count">Cantidad de habitantes</Label>
            <Input
              id="owner-rental-count"
              name="cantidadHabitantes"
              type="number"
              defaultValue={1}
              min={1}
              max={30}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="owner-rental-responsibility">
              Responsable de expensas
            </Label>
            <select
              id="owner-rental-responsibility"
              name="responsableExpensas"
              className={selectClass}
              defaultValue=""
              required
            >
              <option value="" disabled>
                Selecciona el acuerdo
              </option>
              {Object.entries(ResponsableLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="owner-rental-agreement">
            Detalle del acuerdo de expensas (opcional)
          </Label>
          <textarea
            id="owner-rental-agreement"
            name="acuerdoExpensas"
            maxLength={2000}
            className="min-h-20 w-full rounded-md border border-input bg-background p-3 text-sm"
          />
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={saving || !units.length}>
        {saving ? "Registrando…" : "Guardar inquilino y alquiler"}
      </Button>
    </form>
  );
}

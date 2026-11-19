"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { PropietarioList } from "@/components/propietarios/PropietarioList";
import { PropietarioForm } from "@/components/propietarios/PropietarioForm";
import { usePropietarios } from "@/hooks/usePropietarios";
import {
  type Propietario,
  type PropietarioFormData,
} from "@/types/propietario";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function PropietariosClient({
  initialAction,
}: {
  initialAction: string;
}) {
  const router = useRouter();
  const {
    propietarios,
    isLoading,
    error,
    refetch,
    createPropietario,
    updatePropietario,
  } = usePropietarios();

  const [initialAccess, setInitialAccess] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(initialAction === "registrar");
  const [editingPropietario, setEditingPropietario] =
    useState<Propietario | null>(null);

  const changeDialog = (open: boolean) => {
    setDialogOpen(open);
    if (!open && initialAction === "registrar")
      router.replace("/dashboard/admin/propietarios", { scroll: false });
  };

  const handleCreate = () => {
    setEditingPropietario(null);
    setDialogOpen(true);
  };

  const handleEdit = (propietario: Propietario) => {
    setEditingPropietario(propietario);
    setDialogOpen(true);
  };

  const handleSubmit = async (data: PropietarioFormData) => {
    try {
      if (editingPropietario) {
        await updatePropietario({ id: editingPropietario.id, data });
      } else {
        const created = await createPropietario(data);
        if (created.passwordInicial) setInitialAccess(created.passwordInicial);
      }
      changeDialog(false);
      setEditingPropietario(null);
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Error al guardar el propietario",
      );
    }
  };

  const handleCancel = () => {
    changeDialog(false);
    setEditingPropietario(null);
  };

  return (
    <div className="container mx-auto py-8 px-4">
      {initialAccess && <div role="status" className="mb-4 rounded-xl border p-4"><p>Cuenta creada. Entrega esta contraseña inicial al propietario por un medio privado; se muestra solo ahora.</p><code className="break-all">{initialAccess}</code><Button variant="ghost" onClick={() => setInitialAccess(null)}>Ocultar contraseña</Button></div>}
      {error ? (
        <div
          role="alert"
          className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/5 p-5"
        >
          <h1 className="text-2xl font-bold">Propietarios</h1>
          <p>{error.message}</p>
          <Button variant="outline" onClick={() => void refetch()}>
            Reintentar
          </Button>
        </div>
      ) : (
        <PropietarioList
          propietarios={propietarios}
          onEdit={handleEdit}
          onCreate={handleCreate}
          onRefresh={() => void refetch()}
          isLoading={isLoading}
        />
      )}

      <Dialog open={dialogOpen} onOpenChange={changeDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingPropietario
                ? "Editar Propietario"
                : "Registrar Propietario"}
            </DialogTitle>
          </DialogHeader>
          <PropietarioForm
            propietario={editingPropietario || undefined}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

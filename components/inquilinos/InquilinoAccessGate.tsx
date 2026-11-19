"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { House } from "lucide-react";
import { Button } from "@/components/ui/button";

export function InquilinoAccessGate({
  hasCurrentRental,
  children,
}: {
  hasCurrentRental: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  if (
    hasCurrentRental ||
    pathname === "/dashboard/inquilino/reportes-alquileres"
  )
    return children;
  return (
    <div className="p-4 sm:p-8">
      <div className="max-w-xl space-y-3 rounded-2xl border bg-card p-6">
        <House className="h-9 w-9 text-primary" aria-hidden="true" />
        <h1 className="text-2xl font-semibold">Sin alquiler vigente</h1>
        <p className="text-muted-foreground">
          Tu cuenta no tiene un departamento alquilado en la fecha actual.
          Administración o el propietario debe registrar el período para
          habilitar tus expensas, reservas y visitas.
        </p>
        <p className="text-sm">
          Puedes consultar tu historial de alquileres y descargar sus reportes.
        </p>
        <Button asChild>
          <Link href="/dashboard/inquilino/reportes-alquileres">
            Consultar mi historial
          </Link>
        </Button>
      </div>
    </div>
  );
}

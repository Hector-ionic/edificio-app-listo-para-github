import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ReportesAlquileres } from "@/components/inquilinos/ReportesAlquileres";
export const metadata: Metadata = { title: "Mis reportes de alquileres" };
export default function Page() {
  return (
    <div className="p-4 sm:p-6">
      <ReportesAlquileres
        role="propietario"
        toolbar={
          <Button variant="outline" asChild>
            <Link href="/dashboard/propietario/alquileres">
              Gestionar mis inquilinos
            </Link>
          </Button>
        }
      />
    </div>
  );
}

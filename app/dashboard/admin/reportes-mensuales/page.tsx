import type { Metadata } from "next";
import { ReportesMensuales } from "@/components/dashboard/finanzas/ReportesMensuales";

export const metadata: Metadata = { title: "Resumen mensual de expensas" };

export default function Page() {
  return (
    <div className="p-4 sm:p-6">
      <ReportesMensuales />
    </div>
  );
}

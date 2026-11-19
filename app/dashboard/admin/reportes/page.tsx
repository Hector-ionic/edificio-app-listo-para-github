import type { Metadata } from "next";
import { ReportesMensuales } from "@/components/dashboard/finanzas/ReportesMensuales";
export const metadata: Metadata = { title: "Reportes mensuales" };
export default function Page() { return <div className="p-6"><ReportesMensuales /></div>; }

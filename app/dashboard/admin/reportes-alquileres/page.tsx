import type { Metadata } from "next";
import { ReportesAlquileres } from "@/components/inquilinos/ReportesAlquileres";
export const metadata: Metadata = { title: "Reportes de alquileres" };
export default function Page() {
  return (
    <div className="p-4 sm:p-6">
      <ReportesAlquileres role="admin" />
    </div>
  );
}

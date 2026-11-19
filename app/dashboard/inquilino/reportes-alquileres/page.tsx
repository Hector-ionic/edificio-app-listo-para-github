import type { Metadata } from "next";
import { ReportesAlquileres } from "@/components/inquilinos/ReportesAlquileres";
export const metadata: Metadata = { title: "Mi historial de alquileres" };
export default function Page() {
  return (
    <div className="p-4 sm:p-6">
      <ReportesAlquileres role="inquilino" title="Mi historial de alquileres" />
    </div>
  );
}

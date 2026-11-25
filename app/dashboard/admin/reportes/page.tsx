import type { Metadata } from "next";
import { ReportesAdministracion } from "@/components/dashboard/ReportesAdministracion";
export const metadata: Metadata = { title: "Centro de reportes" };
export default function Page() {
  return <ReportesAdministracion />;
}

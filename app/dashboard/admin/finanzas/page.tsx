import type { Metadata } from "next";
import Link from "next/link";
import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FinanzasTabs } from "@/components/dashboard/finanzas/FinanzasTabs";
import { ConfiguracionTab } from "@/components/dashboard/finanzas/ConfiguracionTab";
import { LecturasTab } from "@/components/dashboard/finanzas/LecturasTab";
import { ComprobantesTab } from "@/components/dashboard/finanzas/ComprobantesTab";
import { CalculosTab } from "@/components/dashboard/finanzas/CalculosTab";
import { GastosComunesTab } from "@/components/dashboard/finanzas/GastosComunesTab";
import { MeterPhotoPanel } from "@/components/automation/MeterPhotoPanel";

export const metadata: Metadata = {
  title: "Control de expensas | Administración",
};
export default async function AdminFinanzasPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const requested = (await searchParams).tab;
  const initial = [
    "lecturas",
    "gastos",
    "calculos",
    "comprobantes",
    "fotos",
    "configuracion",
  ].includes(requested || "")
    ? requested!
    : "lecturas";
  return (
    <div className="flex w-full flex-col gap-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Control de expensas
          </h1>
          <p className="mt-2 text-muted-foreground">
            Registra el consumo, prepara el cálculo mensual y conserva los
            comprobantes que entregan los residentes.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/dashboard/admin/reportes">
            <FileDown className="h-4 w-4" />
            Reportes y PDF
          </Link>
        </Button>
      </div>
      <section
        aria-labelledby="flujo-mensual"
        className="rounded-2xl border bg-muted/20 p-4"
      >
        <h2 id="flujo-mensual" className="mb-3 font-semibold">
          Pasos para cerrar el mes
        </h2>
        <ol className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
          <li className="rounded-xl bg-background p-3">
            <strong>1. Lecturas</strong>
            <span className="mt-1 block text-muted-foreground">
              Revisa los números informados y completa los medidores pendientes.
            </span>
          </li>
          <li className="rounded-xl bg-background p-3">
            <strong>2. Gastos comunes</strong>
            <span className="mt-1 block text-muted-foreground">
              Registra servicios respaldados y aprueba los que entran al
              reparto.
            </span>
          </li>
          <li className="rounded-xl bg-background p-3">
            <strong>3. Tarifas</strong>
            <span className="mt-1 block text-muted-foreground">
              Confirma los criterios aprobados antes de calcular.
            </span>
          </li>
          <li className="rounded-xl bg-background p-3">
            <strong>4. Publicación</strong>
            <span className="mt-1 block text-muted-foreground">
          En Lecturas de agua, pulsa “Publicar cálculo y avisar a residentes”.
          El sistema no recibe pagos.
            </span>
          </li>
        </ol>
      </section>
      <FinanzasTabs initial={initial}>
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-xl bg-muted/50 p-1">
          <TabsTrigger value="lecturas">Lecturas de agua</TabsTrigger>
          <TabsTrigger value="gastos">Gastos comunes</TabsTrigger>
          <TabsTrigger value="calculos">Cálculos publicados</TabsTrigger>
          <TabsTrigger value="comprobantes">Comprobantes</TabsTrigger>
          <TabsTrigger value="fotos">Revisión de lecturas</TabsTrigger>
          <TabsTrigger value="configuracion">Tarifas y criterios</TabsTrigger>
        </TabsList>
        <TabsContent value="lecturas">
          <LecturasTab />
        </TabsContent>
        <TabsContent value="gastos">
          <GastosComunesTab />
        </TabsContent>
        <TabsContent value="calculos">
          <CalculosTab />
        </TabsContent>
        <TabsContent value="comprobantes">
          <ComprobantesTab />
        </TabsContent>
        <TabsContent value="fotos">
          <MeterPhotoPanel />
        </TabsContent>
        <TabsContent value="configuracion">
          <ConfiguracionTab />
        </TabsContent>
      </FinanzasTabs>
    </div>
  );
}

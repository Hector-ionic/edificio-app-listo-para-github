import Link from "next/link";
import {
  ArrowRight,
  Droplets,
  Lightbulb,
  FileText,
  Users,
  ShieldCheck,
  CalendarRange,
  Megaphone,
  Wrench,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { BrandMark } from "@/components/layout/BrandMark";
import { BRAND } from "@/lib/brand";

const features = [
  {
    title: "Expensas claras",
    description:
      "Consulta el consumo de agua y los gastos de electricidad común, ascensor, limpieza y otros servicios del edificio.",
    icon: Droplets,
    color: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/35 dark:text-cyan-200",
  },
  {
    title: "Comprobantes e historial",
    description:
      "Revisa el importe comunicado por administración y conserva el comprobante de cada registro en tu portal.",
    icon: FileText,
    color: "bg-teal-100 text-teal-800 dark:bg-teal-900/35 dark:text-teal-200",
  },
  {
    title: "Propietarios e inquilinos",
    description:
      "Accede a la información de tus unidades y mantén el seguimiento de los departamentos alquilados.",
    icon: Users,
    color:
      "bg-amber-100 text-amber-800 dark:bg-amber-900/35 dark:text-amber-200",
  },
  {
    title: "Visitas autorizadas",
    description:
      "Autoriza visitas con un código QR y consulta el registro de entrada y salida desde tu portal.",
    icon: ShieldCheck,
    color: "bg-blue-100 text-blue-800 dark:bg-blue-900/35 dark:text-blue-200",
  },
  {
    title: "Reservas y comunicados",
    description:
      "Consulta la disponibilidad de las áreas comunes y encuentra los avisos de administración.",
    icon: CalendarRange,
    color:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/35 dark:text-emerald-200",
  },
  {
    title: "Incidencias y mantenimiento",
    description:
      "Reporta un problema, sigue su atención y consulta el mantenimiento de los espacios compartidos.",
    icon: Wrench,
    color:
      "bg-violet-100 text-violet-800 dark:bg-violet-900/35 dark:text-violet-200",
  },
];

export default function Home() {
  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-3"
            aria-label={`${BRAND.name}, inicio`}
          >
            <BrandMark className="h-10 w-10" />
            <span className="text-sm font-bold tracking-[0.13em] sm:text-base">
              {BRAND.name}
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild className="rounded-xl px-5">
              <Link href="/login">
                Ingresar <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </header>
      <main>
        <section className="app-surface border-b border-border">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 md:py-24 lg:grid-cols-[1.15fr_1fr]">
            <div>
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-600 dark:bg-teal-300" />
                Gestión residencial
              </p>
              <h1 className="max-w-2xl text-4xl font-bold leading-[1.12] tracking-tight sm:text-5xl lg:text-[3.3rem]">
                Las cuentas claras.
                <br />
                <span className="text-primary">Tu edificio conectado.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Expensas, consumo de agua, residentes y servicios comunes. Toda
                la información para administrar el edificio y mantener a cada
                vecino al tanto.
              </p>
              <Button asChild size="lg" className="mt-8 h-12 rounded-xl px-6">
                <Link href="/login">
                  Entrar a mi portal <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <p className="mt-4 text-xs text-muted-foreground">
                Administración · Propietarios · Inquilinos · Portería
              </p>
            </div>
            <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-xl shadow-primary/5">
              <div className="sidebar-brand flex items-center gap-3 p-6 text-white">
                <BrandMark className="h-11 w-11 border border-white/20" />
                <div>
                  <p className="font-semibold">Control de expensas</p>
                  <p className="mt-1 text-xs text-teal-100">
                    Una factura general, un reparto transparente
                  </p>
                </div>
              </div>
              <div className="space-y-5 p-6 sm:p-8">
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: "Agua y medidores", icon: Droplets },
                    { label: "Electricidad común", icon: Lightbulb },
                    { label: "Ascensor y limpieza", icon: Wrench },
                    { label: "Historial mensual", icon: FileText },
                  ].map(({ label, icon: Icon }) => (
                    <div
                      key={label}
                      className="rounded-xl border border-border bg-muted/40 p-4"
                    >
                      <Icon className="mb-3 h-5 w-5 text-primary" />
                      <p className="text-xs font-medium leading-relaxed">
                        {label}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="space-y-3 border-t border-border pt-5">
                  {[
                    "Administración registra y calcula las expensas",
                    "Cada residente consulta el importe que corresponde",
                    "El comprobante queda en el historial de la unidad",
                  ].map((step) => (
                    <p
                      key={step}
                      className="flex items-start gap-2.5 text-xs leading-relaxed text-muted-foreground"
                    >
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300" />
                      {step}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 md:py-20">
          <div className="mb-10 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              Un espacio para cada tarea
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight">
              La vida del edificio, en orden
            </h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Cada rol encuentra sus registros, avisos y pendientes desde un
              menú organizado por lo que necesita hacer.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ title, description, icon: Icon, color }) => (
              <article
                key={title}
                className="rounded-2xl border border-border bg-card p-6 shadow-sm"
              >
                <div
                  className={`mb-5 flex h-11 w-11 items-center justify-center rounded-xl ${color}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold">{title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>
              </article>
            ))}
          </div>
          <div className="mt-8 flex items-start gap-3 rounded-2xl border border-primary/15 bg-primary/5 p-5">
            <Megaphone className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <p className="text-sm leading-relaxed text-muted-foreground">
              El pago se realiza directamente en administración. El sistema
              comunica el importe de las expensas y conserva los comprobantes
              para su seguimiento.
            </p>
          </div>
        </section>
      </main>
      <footer className="sidebar-brand px-5 py-8 text-white sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <p className="text-sm font-bold tracking-[0.12em]">{BRAND.name}</p>
          <p className="text-xs text-teal-100">
            {BRAND.tagline} · {new Date().getFullYear()}
          </p>
        </div>
      </footer>
    </div>
  );
}

"use client";

import { DashboardStats } from "@/components/dashboard/DashboardStats";
import { DashboardCharts } from "@/components/dashboard/DashboardCharts";
import Link from "next/link";
import {
  Droplets,
  ClipboardList,
  ChartNoAxesCombined,
  ArrowUpRight,
} from "lucide-react";

export default function AdminDashboardPage() {
  return (
    <div className="space-y-8">
      <div className="mb-8">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
          Administración residencial
        </p>
        <h1 className="text-3xl font-bold tracking-tight">Panel general</h1>
        <p className="text-muted-foreground mt-2">
          Resumen general del estado del edificio.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            title: "Consumo de agua",
            detail: "Registrar y revisar medidores",
            href: "/dashboard/admin/finanzas?tab=lecturas",
            icon: Droplets,
            color:
              "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-200",
          },
          {
            title: "Control de expensas",
            detail: "Gastos comunes y comprobantes",
            href: "/dashboard/admin/finanzas",
            icon: ClipboardList,
            color:
              "bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-200",
          },
          {
            title: "Reportes mensuales",
            detail: "Resumen y detalle de cada período",
            href: "/dashboard/admin/reportes",
            icon: ChartNoAxesCombined,
            color:
              "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200",
          },
        ].map(({ title, detail, href, icon: Icon, color }) => (
          <Link
            key={href}
            href={href}
            className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}
            >
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{title}</span>
              <span className="mt-1 block text-xs text-muted-foreground">
                {detail}
              </span>
            </span>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" />
          </Link>
        ))}
      </div>
      <DashboardStats />

      <div className="mt-8">
        <DashboardCharts />
      </div>
    </div>
  );
}

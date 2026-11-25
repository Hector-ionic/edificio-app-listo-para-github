"use client";

import { useSession } from "next-auth/react";
import {
  LayoutDashboard,
  Building2,
  Users,
  House,
  ClipboardList,
  Calendar,
  Megaphone,
  DoorOpen,
  Landmark,
  ShieldCheck,
  Bell,
  Wrench,
  Workflow,
  ChartNoAxesCombined,
} from "lucide-react";
import {
  RoleSidebar,
  type SidebarGroup,
} from "@/components/layout/RoleSidebar";

const groups: SidebarGroup[] = [
  {
    label: "Resumen",
    items: [
      {
        label: "Panel general",
        href: "/dashboard/admin",
        icon: LayoutDashboard,
        exact: true,
      },
      {
        label: "Notificaciones",
        href: "/dashboard/admin/notificaciones",
        icon: Bell,
      },
    ],
  },
  {
    label: "Expensas y residentes",
    items: [
      {
        label: "Control de expensas",
        href: "/dashboard/admin/finanzas",
        icon: ClipboardList,
        links: [
          {
            label: "Consumo de agua y medidores",
            href: "/dashboard/admin/finanzas?tab=lecturas",
          },
          {
            label: "Gastos de servicios comunes",
            href: "/dashboard/admin/finanzas?tab=gastos",
          },
          {
            label: "Registro de comprobantes",
            href: "/dashboard/admin/finanzas?tab=comprobantes",
          },
        ],
      },
      {
        label: "Deudas y pagos registrados",
        href: "/dashboard/admin/estado-cuenta",
        icon: ClipboardList,
      },
      {
        label: "Centro de reportes",
        href: "/dashboard/admin/reportes",
        icon: ChartNoAxesCombined,
        links: [
          { label: "Reportes por módulo", href: "/dashboard/admin/reportes" },
          {
            label: "Resumen mensual de expensas",
            href: "/dashboard/admin/reportes-mensuales",
          },
          {
            label: "Actividad por período",
            href: "/dashboard/admin/reportes-actividad",
          },
          {
            label: "Alquileres y ocupación",
            href: "/dashboard/admin/reportes-alquileres",
          },
        ],
      },
      {
        label: "Departamentos y unidades",
        href: "/dashboard/admin/unidades",
        icon: Building2,
      },
      {
        label: "Propietarios",
        href: "/dashboard/admin/propietarios",
        icon: Users,
        links: [
          {
            label: "Listado de propietarios",
            href: "/dashboard/admin/propietarios",
          },
          {
            label: "Registrar propietario",
            href: "/dashboard/admin/propietarios?accion=registrar",
          },
          {
            label: "Historial de propiedad",
            href: "/dashboard/admin/historial-propiedad",
          },
        ],
      },
      { label: "Inquilinos", href: "/dashboard/admin/inquilinos", icon: House },
      {
        label: "Alquileres y ocupación",
        href: "/dashboard/admin/alquileres",
        icon: ClipboardList,
      },
    ],
  },
  {
    label: "Vida residencial",
    items: [
      { label: "Reservas", href: "/dashboard/admin/reservas", icon: Calendar },
      {
        label: "Áreas comunes",
        href: "/dashboard/admin/areas-comunes",
        icon: Landmark,
      },
      {
        label: "Comunicados",
        href: "/dashboard/admin/comunicados",
        icon: Megaphone,
      },
      {
        label: "Visitas y accesos",
        href: "/dashboard/admin/acceso",
        icon: DoorOpen,
      },
      {
        label: "Incidencias y mantenimiento",
        href: "/dashboard/admin/operaciones",
        icon: Wrench,
      },
    ],
  },
  {
    label: "Administración del sistema",
    items: [
      {
        label: "Cuentas y permisos",
        href: "/dashboard/admin/usuarios",
        icon: ShieldCheck,
      },
      {
        label: "Automatizaciones y respaldos",
        href: "/dashboard/admin/automatizaciones",
        icon: Workflow,
      },
    ],
  },
];

export function Sidebar() {
  const { data: session } = useSession();
  return (
    <RoleSidebar
      groups={groups}
      portal="Administración residencial"
      user={session?.user}
    />
  );
}

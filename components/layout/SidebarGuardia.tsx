"use client";

import { ScanLine, Bell, Wrench } from "lucide-react";
import {
  RoleSidebar,
  type SidebarGroup,
} from "@/components/layout/RoleSidebar";

interface SidebarGuardiaProps {
  user: { name?: string | null; email?: string | null; role?: string };
}

const groups: SidebarGroup[] = [
  {
    label: "Portería",
    items: [
      {
        label: "Ingreso y salida de visitas",
        href: "/dashboard/guardia",
        icon: ScanLine,
        exact: true,
      },
      {
        label: "Notificaciones",
        href: "/dashboard/guardia/notificaciones",
        icon: Bell,
      },
      {
        label: "Incidencias y mantenimiento",
        href: "/dashboard/guardia/operaciones",
        icon: Wrench,
      },
    ],
  },
];

export function SidebarGuardia({ user }: SidebarGuardiaProps) {
  return (
    <RoleSidebar
      groups={groups}
      portal="Portería y control de accesos"
      user={user}
    />
  );
}

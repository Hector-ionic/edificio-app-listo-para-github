"use client";

import {
  LayoutDashboard,
  Building2,
  Calendar,
  Megaphone,
  UserCheck,
  QrCode,
  ClipboardList,
  Bell,
  Wrench,
  ChartNoAxesCombined,
  HousePlus,
} from "lucide-react";
import {
  RoleSidebar,
  type SidebarGroup,
} from "@/components/layout/RoleSidebar";

interface SidebarPropietarioProps {
  user: { name?: string | null; email?: string | null; role?: string };
}

export function SidebarPropietario({ user }: SidebarPropietarioProps) {
  const inquilino = user.role?.toLowerCase() === "inquilino";
  const base = inquilino ? "/dashboard/inquilino" : "/dashboard/propietario";
  const groups: SidebarGroup[] = [
    {
      label: "Mi espacio",
      items: [
        { label: "Mi resumen", href: base, icon: LayoutDashboard, exact: true },
        { label: "Notificaciones", href: `${base}/notificaciones`, icon: Bell },
        {
          label: inquilino ? "Mi departamento" : "Mis departamentos y unidades",
          href: `${base}/unidades`,
          icon: Building2,
        },
        ...(!inquilino ? [{ label: "Alquileres e inquilinos", href: `${base}/alquileres`, icon: HousePlus }] : []),
        { label: inquilino ? "Mi historial de alquileres" : "Reportes de alquileres", href: `${base}/reportes-alquileres`, icon: ChartNoAxesCombined },
        { label: "Mi estado de cuenta", href: `${base}/estado-cuenta`, icon: ClipboardList },
        {
          label: "Expensas y comprobantes",
          href: `${base}/finanzas`,
          icon: ClipboardList,
          links: [
            {
              label: "Consultar consumo de agua",
              href: `${base}/finanzas#consumo`,
            },
            {
              label: "Mi historial de comprobantes",
              href: `${base}/finanzas#comprobantes`,
            },
          ],
        },
      ],
    },
    {
      label: "Vida residencial",
      items: [
        { label: "Reservas", href: `${base}/reservas`, icon: Calendar },
        { label: "Comunicados", href: `${base}/comunicados`, icon: Megaphone },
        { label: "Mis visitas", href: `${base}/visitantes`, icon: UserCheck },
        { label: "Autorizar visita con QR", href: `${base}/qr`, icon: QrCode },
        { label: "Mis incidencias", href: `${base}/incidencias`, icon: Wrench },
      ],
    },
  ];
  return (
    <RoleSidebar
      groups={groups}
      portal={inquilino ? "Portal del inquilino" : "Portal del propietario"}
      user={user}
    />
  );
}

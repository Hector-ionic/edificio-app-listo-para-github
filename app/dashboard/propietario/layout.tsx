import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { SidebarPropietario } from "@/components/layout/SidebarPropietario";
import { DashboardShell } from "@/components/layout/DashboardShell";

export default async function PropietarioDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  // Solo propietarios acceden a este portal
  const role = session.user.role?.toLowerCase();
  if (role !== "propietario") {
    // Si es admin, redirigir al dashboard admin
    redirect(
      role === "inquilino"
        ? "/dashboard/inquilino"
        : role === "guardia"
          ? "/dashboard/guardia"
          : "/dashboard/admin",
    );
  }

  return (
    <div className="flex min-h-screen w-full bg-background">
      <DashboardShell sidebar={<SidebarPropietario user={session.user} />}>
        {children}
      </DashboardShell>
    </div>
  );
}

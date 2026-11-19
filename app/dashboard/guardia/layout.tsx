import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { SidebarGuardia } from "@/components/layout/SidebarGuardia";
import { DashboardShell } from "@/components/layout/DashboardShell";

export default async function GuardiaDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  // Solo guardias acceden a este portal
  const role = session.user.role?.toLowerCase();
  if (role !== "guardia") {
    if (role === "admin" || role === "administrador") {
      redirect("/dashboard/admin");
    } else {
      redirect(
        role === "inquilino"
          ? "/dashboard/inquilino"
          : "/dashboard/propietario",
      );
    }
  }

  return (
    <div className="flex min-h-screen w-full bg-background">
      <DashboardShell sidebar={<SidebarGuardia user={session.user} />}>
        {children}
      </DashboardShell>
    </div>
  );
}

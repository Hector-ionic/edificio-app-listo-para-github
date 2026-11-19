import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { DashboardShell } from "@/components/layout/DashboardShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "Admin")
    redirect(
      `/dashboard/${session.user.role === "Guardia" ? "guardia" : session.user.role === "Inquilino" ? "inquilino" : "propietario"}`,
    );
  return (
    <div className="flex min-h-screen w-full bg-background">
      <DashboardShell sidebar={<Sidebar />}>{children}</DashboardShell>
    </div>
  );
}

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getResidentContext } from "@/lib/resident-access";
import { redirect } from "next/navigation";
import { SidebarPropietario } from "@/components/layout/SidebarPropietario";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { InquilinoAccessGate } from "@/components/inquilinos/InquilinoAccessGate";

export default async function InquilinoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (session.user.role.toLowerCase() !== "inquilino")
    redirect(`/dashboard/${session.user.role.toLowerCase()}`);
  const context = await getResidentContext(prisma, session.user.id);
  return (
    <div className="flex min-h-screen w-full bg-background">
      <DashboardShell sidebar={<SidebarPropietario user={session.user} />}>
        <InquilinoAccessGate hasCurrentRental={context.units.length > 0}>
          {children}
        </InquilinoAccessGate>
      </DashboardShell>
    </div>
  );
}

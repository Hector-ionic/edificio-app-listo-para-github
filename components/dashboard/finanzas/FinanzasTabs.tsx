"use client";
import { useRouter } from "next/navigation";
import { Tabs } from "@/components/ui/tabs";

export function FinanzasTabs({
  initial,
  children,
}: {
  initial: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <Tabs
      key={initial}
      defaultValue={initial}
      className="w-full"
      onValueChange={(value) =>
        router.replace(
          `/dashboard/admin/finanzas?tab=${encodeURIComponent(value)}`,
          { scroll: false },
        )
      }
    >
      {children}
    </Tabs>
  );
}

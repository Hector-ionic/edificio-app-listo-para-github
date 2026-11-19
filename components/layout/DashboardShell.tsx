"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { BrandMark } from "@/components/layout/BrandMark";
import { BRAND } from "@/lib/brand";
import { SidebarDisplayProvider } from "@/components/layout/SidebarDisplayContext";

interface DashboardShellProps {
  sidebar: React.ReactNode;
  children: React.ReactNode;
  brandTitle?: string;
}

export function DashboardShell({
  sidebar,
  children,
  brandTitle = BRAND.name,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [drawer, setDrawer] = useState({ path: pathname, open: false });
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const mobileOpen = drawer.path === pathname && drawer.open;
  const setMobileOpen = (open: boolean) => setDrawer({ path: pathname, open });

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeOnDesktop = () => {
      if (desktop.matches)
        setDrawer((current) => ({ ...current, open: false }));
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <>
      <a
        href="#contenido-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground"
      >
        Ir al contenido principal
      </a>
      <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <header className="dashboard-header fixed inset-x-0 top-0 z-30 h-16 items-center justify-between border-b border-primary/20 bg-card/95 px-4 backdrop-blur">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-9 w-9" />
            <div>
              <span className="block text-xs font-bold tracking-[0.1em]">
                {brandTitle}
              </span>
              <span className="text-[10px] text-muted-foreground">
                Gestión residencial
              </span>
            </div>
          </div>
          <Dialog.Trigger asChild>
            <button
              type="button"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
              aria-label="Abrir menú de navegación"
            >
              <Menu className="h-5 w-5" />
            </button>
          </Dialog.Trigger>
        </header>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-[2px] duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none print:hidden" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-50 h-dvh w-72 max-w-[86vw] bg-card shadow-2xl outline-none duration-200 data-[state=open]:animate-in data-[state=open]:slide-in-from-left-full data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left-full motion-reduce:animate-none print:hidden"
            onClick={(event) => {
              if ((event.target as HTMLElement).closest("a"))
                setMobileOpen(false);
            }}
          >
            <Dialog.Title className="sr-only">
              Menú de navegación de {BRAND.name}
            </Dialog.Title>
            {sidebar}
            <Dialog.Close asChild>
              <button
                type="button"
                className="absolute right-2 top-2 z-30 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none"
                aria-label="Cerrar menú de navegación"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <div
        className={`dashboard-sidebar sticky top-0 z-20 h-svh shrink-0 self-start transition-[width] duration-200 ease-out motion-reduce:transition-none ${desktopCollapsed ? "w-20" : "w-72"}`}
      >
        <SidebarDisplayProvider
          collapsed={desktopCollapsed}
          onToggle={() => setDesktopCollapsed((current) => !current)}
        >
          {sidebar}
        </SidebarDisplayProvider>
      </div>
      <main
        id="contenido-principal"
        className="app-surface min-w-0 flex-1 px-4 pb-8 pt-24 md:p-8 print:p-0"
      >
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
    </>
  );
}

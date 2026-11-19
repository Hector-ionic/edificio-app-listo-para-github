"use client";

import { useId, useState } from "react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  ChevronDown,
  ChevronRight,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { BrandMark } from "@/components/layout/BrandMark";
import { BRAND } from "@/lib/brand";
import { useSidebarDisplay } from "@/components/layout/SidebarDisplayContext";

export type SidebarItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  exact?: boolean;
  links?: { label: string; href: string }[];
};
export type SidebarGroup = { label: string; items: SidebarItem[] };

export function RoleSidebar({
  groups,
  portal,
  user,
}: {
  groups: SidebarGroup[];
  portal: string;
  user?: { name?: string | null; email?: string | null };
}) {
  const pathname = usePathname();
  const display = useSidebarDisplay();
  const collapsed = display?.collapsed ?? false;
  const navigationId = useId();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  return (
    <aside className="app-sidebar flex h-full min-h-0 w-full shrink-0 flex-col overflow-hidden border-r border-border bg-card shadow-sm">
      <div
        className={`sidebar-brand flex min-h-24 shrink-0 items-center border-b border-white/10 ${collapsed ? "flex-col gap-2 px-2 py-3" : "gap-3 px-4 py-5"}`}
      >
        <BrandMark
          className={`${collapsed ? "h-8 w-8" : "h-11 w-11"} border border-white/20`}
        />
        <div className={collapsed ? "sr-only" : "min-w-0 flex-1"}>
          <p className="text-sm font-bold tracking-[0.12em] text-white">
            {BRAND.name}
          </p>
          <p title={portal} className="mt-1 truncate text-xs text-teal-100">
            {portal}
          </p>
        </div>
        {display && (
          <button
            type="button"
            onClick={display.toggle}
            aria-label={collapsed ? "Expandir menú" : "Contraer menú"}
            title={collapsed ? "Expandir menú" : "Contraer menú"}
            aria-expanded={!collapsed}
            aria-controls={navigationId}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      <nav
        id={navigationId}
        aria-label={`Navegación: ${portal}`}
        className={`min-h-0 flex-1 overflow-y-auto overscroll-y-contain py-5 ${collapsed ? "space-y-3 px-2" : "space-y-5 px-3"}`}
      >
        {groups.map((group) => (
          <div
            key={group.label}
            className={
              collapsed
                ? "border-t border-border/60 pt-3 first:border-t-0 first:pt-0"
                : undefined
            }
          >
            <p
              className={
                collapsed
                  ? "sr-only"
                  : "mb-2 flex items-center gap-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-primary"
              }
            >
              <span
                className="h-1 w-3 rounded-full bg-primary/40"
                aria-hidden="true"
              />
              {group.label}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const isActive = item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
                const isExpanded = expanded[item.href] ?? isActive;
                const submenuId = `opciones-${item.href.replaceAll("/", "-")}`;
                return (
                  <div key={item.href}>
                    <div className="relative">
                      <Link
                        href={item.href}
                        aria-label={collapsed ? item.label : undefined}
                        title={collapsed ? item.label : undefined}
                        aria-current={isActive ? "page" : undefined}
                        onClick={
                          item.links
                            ? () =>
                                setExpanded((current) => ({
                                  ...current,
                                  [item.href]: true,
                                }))
                            : undefined
                        }
                        className={`sidebar-link group flex min-h-11 items-center gap-3 rounded-xl border py-3 ${collapsed ? "justify-center px-2" : `px-3 ${item.links ? "pr-12" : ""}`} text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${isActive ? "border-primary/20 text-primary" : "border-transparent text-foreground/85 hover:border-primary/10 hover:bg-accent/60 hover:text-accent-foreground"}`}
                      >
                        <item.icon
                          className={`${collapsed ? "h-5 w-5" : "h-4 w-4"} shrink-0 ${isActive ? "text-primary" : "text-muted-foreground group-hover:text-primary"}`}
                        />
                        <span className={collapsed ? "sr-only" : "flex-1"}>
                          {item.label}
                        </span>
                      </Link>
                      {item.links && !collapsed && (
                        <button
                          type="button"
                          aria-label={`${isExpanded ? "Ocultar" : "Mostrar"} opciones de ${item.label}`}
                          aria-expanded={isExpanded}
                          aria-controls={submenuId}
                          onClick={() =>
                            setExpanded((current) => ({
                              ...current,
                              [item.href]: !isExpanded,
                            }))
                          }
                          className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-primary transition-colors hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none md:h-9 md:w-9"
                        >
                          {isExpanded ? (
                            <ChevronDown
                              aria-hidden="true"
                              className="h-4 w-4"
                            />
                          ) : (
                            <ChevronRight
                              aria-hidden="true"
                              className="h-4 w-4"
                            />
                          )}
                        </button>
                      )}
                    </div>
                    {item.links && (
                      <div
                        id={submenuId}
                        hidden={!isExpanded || collapsed}
                        className="ml-5 mt-2 space-y-1 border-l-2 border-primary/20 pl-3"
                      >
                        {item.links.map((link) => (
                          <Link
                            key={link.href}
                            href={link.href}
                            className="flex min-h-11 items-center rounded-lg px-2 py-2 text-xs leading-relaxed text-muted-foreground transition-colors hover:bg-accent/70 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none md:min-h-9"
                          >
                            {link.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div
        className={`shrink-0 space-y-3 border-t border-border bg-secondary/35 ${collapsed ? "p-2" : "p-4"}`}
      >
        {user && (
          <div className={collapsed ? "sr-only" : "px-1"}>
            <p className="truncate text-xs font-semibold text-foreground">
              {user.name}
            </p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {user.email}
            </p>
          </div>
        )}
        <div
          className={`flex items-center gap-2 ${collapsed ? "flex-col" : ""}`}
        >
          <Button
            variant="ghost"
            size={collapsed ? "icon" : "default"}
            aria-label={collapsed ? "Cerrar sesión" : undefined}
            title={collapsed ? "Cerrar sesión" : undefined}
            className={`${collapsed ? "justify-center" : "flex-1 justify-start gap-2"} text-muted-foreground hover:text-destructive`}
            onClick={() => signOut({ callbackUrl: "/login" })}
          >
            <LogOut className="h-4 w-4" />
            <span className={collapsed ? "sr-only" : "text-xs"}>
              Cerrar sesión
            </span>
          </Button>
          <ThemeToggle />
        </div>
      </div>
    </aside>
  );
}

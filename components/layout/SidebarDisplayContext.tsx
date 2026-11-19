"use client";

import { createContext, useContext } from "react";

type SidebarDisplay = { collapsed: boolean; toggle: () => void };

const SidebarDisplayContext = createContext<SidebarDisplay | null>(null);

export function SidebarDisplayProvider({
  collapsed,
  onToggle,
  children,
}: {
  collapsed: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <SidebarDisplayContext.Provider value={{ collapsed, toggle: onToggle }}>
      {children}
    </SidebarDisplayContext.Provider>
  );
}

export function useSidebarDisplay() {
  return useContext(SidebarDisplayContext);
}

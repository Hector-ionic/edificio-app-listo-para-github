"use client"

import { createContext, useContext } from "react"

export interface ToastInput { title: string; description?: string; variant?: "default" | "destructive" }
export interface Toast extends ToastInput { id: string }
export const ToastContext = createContext<{ toast: (input: ToastInput) => void; toasts: Toast[]; dismiss: (id: string) => void } | null>(null)
export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error("useToast debe usarse dentro de ToastProvider")
  return context
}

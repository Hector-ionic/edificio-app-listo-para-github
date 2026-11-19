"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { ToastContext, type Toast, type ToastInput } from "@/hooks/use-toast"

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const dismiss = useCallback((id: string) => {
    clearTimeout(timers.current.get(id))
    timers.current.delete(id)
    setToasts(current => current.filter(t => t.id !== id))
  }, [])
  const toast = useCallback((input: ToastInput) => {
    const id = crypto.randomUUID()
    setToasts(current => [...current, { ...input, id }])
    timers.current.set(id, setTimeout(() => dismiss(id), 6000))
  }, [dismiss])
  useEffect(() => {
    const activeTimers = timers.current
    return () => { activeTimers.forEach(clearTimeout); activeTimers.clear() }
  }, [])

  return <ToastContext.Provider value={{ toast, toasts, dismiss }}>
    {children}
    <div aria-live="polite" aria-atomic="false" className="fixed bottom-4 right-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3">
      {toasts.map(item => <div key={item.id} role={item.variant === "destructive" ? "alert" : "status"} className={`rounded-xl border bg-card p-4 shadow-lg ${item.variant === "destructive" ? "border-red-500" : "border-emerald-500"}`}>
        <div className="flex items-start justify-between gap-3"><strong>{item.title}</strong><button aria-label="Cerrar notificación" onClick={() => dismiss(item.id)}>×</button></div>
        {item.description && <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>}
      </div>)}
    </div>
  </ToastContext.Provider>
}

"use client"

import { useEffect, useState, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { CheckCircle2, XCircle, Clock, Building2 } from "lucide-react"
import { calendarDate } from "@/lib/dates"
import { format } from "date-fns"
import { es } from "date-fns/locale"

type Validation = { valid: boolean; message: string; visitante: string; fechaVisita: string; unidadNumero: string }

function ValidadorCredencial() {
  const params = useSearchParams()
  const id = params.get("v")
  const token = params.get("t")
  const [result, setResult] = useState<Validation | null>(null)
  const [error, setError] = useState("")
  useEffect(() => {
    if (!id || !token) return
    const controller = new AbortController()
    async function validate() {
      try {
        const query = new URLSearchParams({ v: id!, t: token! })
        const response = await fetch("/api/acceso/validar?" + query, { signal: controller.signal, cache: "no-store" })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || "No se pudo validar la autorización")
        setError("")
        setResult(data)
      } catch (error) {
        if (!controller.signal.aborted) { setResult(null); setError(error instanceof Error ? error.message : "Error de validación") }
      }
    }
    void validate()
    const timer = setInterval(() => { void validate() }, 30000)
    return () => { controller.abort(); clearInterval(timer) }
  }, [id, token])

  const invalidLink = !id || !token
  if (invalidLink || error) return <div className="min-h-screen flex items-center justify-center p-6"><div className="max-w-md text-center space-y-4"><XCircle className="mx-auto h-16 w-16 text-red-600" /><h1 className="text-2xl font-bold">Autorización no válida</h1><p>{invalidLink ? "Este enlace no contiene una autorización vigente. Solicita un QR nuevo al propietario." : error}</p></div></div>
  if (!result) return <div className="p-12 text-center">Verificando autorización...</div>
  const Icon = result.valid ? CheckCircle2 : Clock
  return <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6"><article className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-xl">
    <div className={result.valid ? "bg-emerald-600 text-white p-8 text-center" : "bg-amber-600 text-white p-8 text-center"}>
      <Icon className="mx-auto w-16 h-16 mb-4" /><h1 className="text-2xl font-bold">{result.valid ? "Acceso válido" : "Acceso no habilitado"}</h1><p className="mt-2">{result.message}</p>
    </div>
    <div className="p-8 space-y-5 text-slate-800"><h2 className="text-xl font-semibold">{result.visitante}</h2><p className="flex gap-2"><Building2 />Unidad {result.unidadNumero}</p><p>{format(calendarDate(result.fechaVisita), "EEEE, d 'de' MMMM yyyy", { locale: es })}</p><p className="text-sm text-slate-500">Presenta esta autorización al personal de seguridad para registrar tu ingreso.</p></div>
  </article></main>
}
export default function ValidarAccesoPage() { return <Suspense fallback={<div className="p-12 text-center">Cargando...</div>}><ValidadorCredencial /></Suspense> }

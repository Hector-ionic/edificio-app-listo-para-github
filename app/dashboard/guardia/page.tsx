"use client"

import { useState, useCallback } from "react"
import { Scanner } from "@yudiel/react-qr-scanner"
import { 
  CheckCircle2, 
  Clock, 
  MapPin, 
  User, 
  CalendarDays,
  ScanLine,
  RefreshCcw,
  AlertCircle,
  ClipboardList
} from "lucide-react"
import { format } from "date-fns"
import { calendarDate, visitStatus } from "@/lib/dates"
import { es } from "date-fns/locale"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import AccesoClient from "@/components/acceso/AccesoClient"
import { Button } from "@/components/ui/button"

type VisitanteData = {
  id: string
  nombres: string
  apellidos: string
  estado: string
  fechaVisita: string
  horaEntrada: string | null
  horaSalida: string | null
  unidad: {
    id: string
    numeroNombre: string
    bloque: string
  }
}

// Beep sound using Web Audio API
function playBeep(success: boolean) {
  try {
    const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    const oscillator = audioCtx.createOscillator()
    const gainNode = audioCtx.createGain()
    
    oscillator.connect(gainNode)
    gainNode.connect(audioCtx.destination)
    
    oscillator.frequency.value = success ? 800 : 300
    oscillator.type = "sine"
    gainNode.gain.value = 0.3
    
    oscillator.start()
    oscillator.stop(audioCtx.currentTime + (success ? 0.15 : 0.3))
  } catch {
    // Audio not supported, silently ignore
  }
}

function triggerVibration(success: boolean) {
  try {
    if ("vibrate" in navigator) {
      navigator.vibrate(success ? 200 : [100, 50, 100])
    }
  } catch {
    // Vibration not supported
  }
}

export default function GuardiaDashboard() {
  const [isScanning, setIsScanning] = useState(true)
  const [data, setData] = useState<VisitanteData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isValid, setIsValid] = useState<boolean>(false)
  const [isExpired, setIsExpired] = useState<boolean>(false)
  const [isMarking, setIsMarking] = useState(false)

  const handleScan = useCallback(async (text: string) => {
    try {
      setIsScanning(false)
      setError(null)
      
      let visitanteId = text.startsWith("VISITA:") ? text.slice(7) : text
      
      if (text.includes("v=")) {
        const urlParams = new URLSearchParams(text.split('?')[1])
        visitanteId = urlParams.get("v") || ""
      }
      
      if (text.includes("q=")) {
        throw new Error("Este código QR utiliza un formato antiguo y ya no es válido. Pide al propietario que genere uno nuevo.")
      }

      if (!visitanteId) {
        throw new Error("El código QR no contiene un ID válido.")
      }

      const res = await fetch(`/api/visitantes/${encodeURIComponent(visitanteId)}`)
      if (!res.ok) {
        if (res.status === 404) throw new Error("Visitante no encontrado en la base de datos.")
        throw new Error("Error al consultar el visitante.")
      }

      const visitante: VisitanteData = await res.json()
      setData(visitante)
      
      const validity = visitStatus(visitante)
      setIsValid(validity.valid)
      setIsExpired(!validity.valid)
      if (!validity.valid) setError(validity.message)
      playBeep(validity.valid)
      triggerVibration(validity.valid)

    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "El código QR es inválido o no pertenece a este sistema."
      console.error(err)
      setError(message)
      setIsValid(false)
      setData(null)
      playBeep(false)
      triggerVibration(false)
    }
  }, [])

  const handleMarcarEntrada = async (estado: "EN_CURSO" | "FINALIZADA" = "EN_CURSO") => {
    if (!data) return
    setIsMarking(true)
    try {
      const res = await fetch(`/api/visitantes/${data.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado })
      })
      if (!res.ok) throw new Error("No se pudo marcar la entrada")
      
      const updated = await res.json()
      setData(updated)
      const status = visitStatus(updated)
      setIsValid(status.valid)
      setIsExpired(!status.valid)
      playBeep(true)
      triggerVibration(true)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error desconocido"
      alert(message)
    } finally {
      setIsMarking(false)
    }
  }

  const resetScanner = () => {
    setData(null)
    setError(null)
    setIsValid(false)
    setIsExpired(false)
    setIsScanning(true)
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex gap-3 text-sm"><a className="text-primary underline" href="/dashboard/guardia/notificaciones">Notificaciones</a><a className="text-primary underline" href="/dashboard/guardia/operaciones">Incidencias y mantenimiento</a></div>
      <div className="flex flex-col gap-2 mb-4">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Portal del Guardia</h1>
        <p className="text-muted-foreground">Gestiona el control de accesos del edificio.</p>
      </div>

      <Tabs defaultValue="escaner" className="w-full">
        <TabsList className="grid w-full grid-cols-2 mb-8 h-14 bg-muted/50 p-1 rounded-2xl">
          <TabsTrigger value="escaner" className="text-base gap-2 rounded-xl data-[state=active]:bg-background data-[state=active]:shadow-sm transition-all">
            <ScanLine className="w-5 h-5" />
            Escáner QR
          </TabsTrigger>
          <TabsTrigger value="manual" className="text-base gap-2 rounded-xl data-[state=active]:bg-background data-[state=active]:shadow-sm transition-all">
            <ClipboardList className="w-5 h-5" />
            Registro Manual
          </TabsTrigger>
        </TabsList>

        <TabsContent value="escaner" className="mt-0">
          <div className="max-w-2xl mx-auto">
            {isScanning ? (
              <div className="bg-card rounded-3xl p-6 shadow-xl shadow-black/5 border border-border flex flex-col items-center">
                <div className="w-full aspect-square max-w-sm rounded-2xl overflow-hidden bg-slate-900 relative">
                  <Scanner 
                    onScan={(result) => {
                      if (result && result.length > 0) {
                        handleScan(result[0].rawValue)
                      }
                    }} 
                    components={{
                      finder: true,
                    }}
                    allowMultiple={false}
                    scanDelay={500}
                  />
                  {/* Scan overlay animation */}
                  <div className="absolute inset-0 pointer-events-none border-2 border-primary/50 rounded-2xl z-10" />
                  <div className="absolute left-0 right-0 h-1 bg-primary/80 shadow-[0_0_15px_3px] shadow-primary/50 animate-scan-line z-10" />
                </div>
                <div className="mt-6 flex items-center gap-2 text-muted-foreground">
                  <ScanLine className="w-5 h-5" />
                  <p className="font-medium">Apunta la cámara al código QR</p>
                </div>
              </div>
            ) : (
              <div className="bg-card rounded-3xl shadow-2xl overflow-hidden border border-border relative transition-all animate-in fade-in slide-in-from-bottom-4">
                
                {error ? (
                  <div className="p-8 flex flex-col items-center justify-center text-white bg-red-500 relative overflow-hidden">
                    <div className="absolute inset-0 opacity-10">
                      <div className="absolute top-0 -left-10 w-40 h-40 bg-white rounded-full mix-blend-overlay" />
                      <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-white rounded-full mix-blend-overlay" />
                    </div>
                    <div className="relative z-10 flex flex-col items-center">
                      <AlertCircle className="w-20 h-20 mb-4 animate-in zoom-in duration-300" />
                      <h1 className="text-3xl font-bold tracking-tight text-center">Acceso Denegado</h1>
                      <p className="opacity-90 mt-2 font-medium text-center">{error}</p>
                    </div>
                  </div>
                ) : data ? (
                  <>
                    {/* Cabecera del ticket/credencial */}
                    <div className={`p-8 flex flex-col items-center justify-center text-white relative overflow-hidden ${
                      isValid && !isExpired ? "bg-emerald-500" : "bg-red-500"
                    }`}>
                      <div className="absolute inset-0 opacity-10">
                        <div className="absolute top-0 -left-10 w-40 h-40 bg-white rounded-full mix-blend-overlay" />
                        <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-white rounded-full mix-blend-overlay" />
                      </div>
                      
                      <div className="relative z-10 flex flex-col items-center">
                        {isValid && !isExpired ? (
                          <>
                            <CheckCircle2 className="w-20 h-20 mb-4 animate-in zoom-in duration-300" />
                            <h1 className="text-3xl font-bold tracking-tight text-center">Acceso Válido</h1>
                            <p className="opacity-90 mt-2 font-medium text-center">
                              {data.estado === "EN_CURSO" ? "Visitante actualmente en el edificio" : "Credencial Autorizada"}
                            </p>
                          </>
                        ) : (
                          <>
                            <Clock className="w-20 h-20 mb-4 animate-in zoom-in duration-300" />
                            <h1 className="text-3xl font-bold tracking-tight text-center">Acceso Expirado</h1>
                            <p className="opacity-90 mt-2 font-medium text-center">Esta credencial ya no es válida</p>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Detalles del visitante */}
                    <div className="p-8 space-y-6 bg-card">
                      <div className="text-center space-y-1 mb-8">
                        <h2 className="text-2xl font-bold text-foreground uppercase tracking-wide">
                          {data.nombres} {data.apellidos}
                        </h2>
                        <p className="text-muted-foreground font-medium flex items-center justify-center gap-1.5">
                          <User className="w-4 h-4" /> Visitante
                        </p>
                      </div>

                      <div className="space-y-5">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-blue-500/10 dark:bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                            <MapPin className="w-5 h-5 text-blue-500" />
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Destino</p>
                            <p className="font-semibold text-foreground text-lg">Unidad {data.unidad.numeroNombre}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-purple-500/10 dark:bg-purple-500/20 flex items-center justify-center flex-shrink-0">
                            <CalendarDays className="w-5 h-5 text-purple-500" />
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Fecha Autorizada</p>
                            <p className="font-semibold text-foreground">
                              {format(calendarDate(data.fechaVisita), "EEEE, d 'de' MMMM yyyy", { locale: es })}
                            </p>
                          </div>
                        </div>
                      </div>

                      {data.estado === "EN_CURSO" && <Button className="w-full mt-4" disabled={isMarking} onClick={()=>void handleMarcarEntrada("FINALIZADA")}>Registrar salida</Button>}
                      {isValid && !isExpired && data.estado === "PROGRAMADA" && (
                        <div className="pt-4 border-t mt-6">
                          <Button 
                            className="w-full h-14 text-lg bg-emerald-600 hover:bg-emerald-700" 
                            onClick={() => void handleMarcarEntrada()}
                            disabled={isMarking}
                          >
                            <CheckCircle2 className="w-6 h-6 mr-2" />
                            {isMarking ? "Registrando..." : "Registrar Entrada"}
                          </Button>
                        </div>
                      )}
                    </div>
                  </>
                ) : null}

                {/* Botón Escanear Nuevo */}
                <div className="p-6 bg-muted/50 border-t border-border flex justify-center relative z-20">
                  <button
                    onClick={resetScanner}
                    className="flex items-center gap-2 px-6 py-3 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-medium transition-all shadow-md w-full justify-center"
                  >
                    <RefreshCcw className="w-5 h-5" />
                    Escanear otro código
                  </button>
                </div>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="manual" className="mt-0">
          <div className="bg-card rounded-2xl shadow-sm border p-6">
            <AccesoClient />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

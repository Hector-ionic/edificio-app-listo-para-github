"use client"

import { todayInBolivia, calendarDate } from "@/lib/dates"

import { useState, useEffect } from "react"
import { QRCodeSVG } from "qrcode.react"
import { QrCode, Download, RefreshCw, AlertCircle, UserCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { format } from "date-fns"
import { es } from "date-fns/locale"

type Unidad = {
  unidadId: string
  unidad: { id: string; numeroNombre: string }
}

type QRData = {
  tipo: "acceso_visitante"
  propietarioId: string
  propietarioNombre: string
  unidadId: string
  unidadNumero: string
  visitante: string
  fechaVisita: string
  expiracion: string
  emitidoEn: string
}

export default function AccesoQRPage() {
  const [misUnidades, setMisUnidades] = useState<Unidad[]>([])
  const [propietario, setPropietario] = useState<{ id: string; nombres: string; apellidos: string } | null>(null)
  const [loading, setLoading] = useState(true)

  // Formulario
  const [unidadId, setUnidadId] = useState("")
  const [nombreVisitante, setNombreVisitante] = useState("")
  const [fechaVisita, setFechaVisita] = useState(todayInBolivia())
  const [horaDesde, setHoraDesde] = useState("00:00")
  const [horaHasta, setHoraHasta] = useState("23:59")

  // QR generado
  const [qrData, setQrData] = useState<QRData | null>(null)
  const [qrString, setQrString] = useState("")

  useEffect(() => {
    fetchData()
  }, [])

  async function fetchData() {
    setLoading(true)
    const res = await fetch("/api/propietario/mis-datos")
    const data = await res.json()
    setPropietario(data)
    setMisUnidades(data?.unidades ?? [])
    if (data?.unidades?.length > 0) {
      setUnidadId(data.unidades[0].unidadId)
    }
    setLoading(false)
  }

  async function generarQR() {
    if (!unidadId || !nombreVisitante || !fechaVisita || !propietario) return

    const unidad = misUnidades.find(u => u.unidadId === unidadId)
    if (!unidad) return

    setLoading(true)
    try {
      // 1. Guardar en BD
      const res = await fetch("/api/propietario/mis-visitantes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unidadId: unidad.unidadId,
          nombres: nombreVisitante,
          apellidos: "", // El campo actual asume un solo input
          fechaVisita: fechaVisita, horaDesde, horaHasta,
          notas: "Autorizado por residente (Código QR)",
        })
      })

      if (!res.ok) throw new Error("Error al registrar la visita")
      
      const visitanteRegistrado = await res.json()

      const expiracion = new Date(fechaVisita + "T"+horaHasta+":59-04:00")

      const data: QRData = {
        tipo: "acceso_visitante",
        propietarioId: propietario.id,
        propietarioNombre: `${propietario.nombres} ${propietario.apellidos}`,
        unidadId: unidad.unidadId,
        unidadNumero: unidad.unidad.numeroNombre,
        visitante: nombreVisitante,
        fechaVisita: fechaVisita,
        expiracion: expiracion.toISOString(),
        emitidoEn: new Date().toISOString(),
      }

      setQrData(data)
      
      // 2. Codificar SOLO el ID en el QR en lugar de Base64 de datos sensibles
      const baseUrl = typeof window !== "undefined" ? window.location.origin : ""
      setQrString(`${baseUrl}/validar-acceso?v=${visitanteRegistrado.id}&t=${encodeURIComponent(visitanteRegistrado.qrToken)}`)
    } catch (error) {
      console.error(error)
      alert("No se pudo generar el código QR. Intente de nuevo.")
    } finally {
      setLoading(false)
    }
  }

  function descargarQR() {
    const svg = document.getElementById("qr-code")
    if (!svg) return

    const svgData = new XMLSerializer().serializeToString(svg)
    const canvas = document.createElement("canvas")
    const ctx = canvas.getContext("2d")
    const img = new Image()
    img.onload = () => {
      canvas.width = img.width
      canvas.height = img.height
      ctx?.drawImage(img, 0, 0)
      const pngFile = canvas.toDataURL("image/png")
      const downloadLink = document.createElement("a")
      downloadLink.download = `acceso-${qrData?.visitante?.replace(/\s/g, "_")}-${qrData?.fechaVisita}.png`
      downloadLink.href = pngFile
      downloadLink.click()
    }
    img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svgData)))
  }

  if (loading) {
    return (
      <div className="p-6 space-y-4 animate-pulse">
        <div className="h-8 w-64 bg-muted rounded" />
        <div className="h-4 w-96 bg-muted rounded" />
        <div className="h-96 bg-muted rounded-xl" />
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Código QR de Acceso</h1>
        <p className="text-muted-foreground mt-1">
          Genera códigos QR para autorizar el ingreso de tus visitantes
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Panel izquierdo - Formulario */}
        <div className="rounded-2xl border border-border bg-card p-6 space-y-5 shadow-sm">
          <h2 className="font-semibold flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-primary" />
            Datos del visitante
          </h2>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="unidad">Unidad que recibe</Label>
              <select
                id="unidad"
                value={unidadId}
                onChange={e => setUnidadId(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {misUnidades.map(u => (
                  <option key={u.unidadId} value={u.unidadId}>{u.unidad.numeroNombre}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="visitante">Nombre del visitante</Label>
              <Input
                id="visitante"
                placeholder="Nombre completo del visitante"
                value={nombreVisitante}
                onChange={e => setNombreVisitante(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fecha">Fecha de visita</Label>
              <Input
                id="fecha"
                type="date"
                value={fechaVisita}
                min={todayInBolivia()}
                onChange={e => setFechaVisita(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3"><label className="text-sm">Ingreso desde<Input type="time" value={horaDesde} onChange={e=>setHoraDesde(e.target.value)}/></label><label className="text-sm">Ingreso hasta<Input type="time" value={horaHasta} onChange={e=>setHoraHasta(e.target.value)}/></label></div>
          <div className="pt-2 space-y-2">
            <Button
              onClick={generarQR}
              className="w-full gap-2"
              disabled={!unidadId || !nombreVisitante || !fechaVisita}
            >
              <QrCode className="w-4 h-4" />
              Generar Código QR
            </Button>
            {qrData && (
              <Button variant="outline" onClick={() => { setQrData(null); setQrString("") }} className="w-full gap-2">
                <RefreshCw className="w-4 h-4" />
                Limpiar
              </Button>
            )}
          </div>

          {/* Aviso de seguridad */}
          <div className="p-3 rounded-lg bg-muted/50 border border-border">
            <div className="flex items-start gap-2 text-xs text-muted-foreground">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <p>
                El código QR contiene información de autorización válida para el día seleccionado.
                Compártelo solo con la persona que va a visitar tu unidad.
              </p>
            </div>
          </div>
        </div>

        {/* Panel derecho - QR */}
        <div className="rounded-2xl border border-border bg-card p-6 flex flex-col items-center justify-center min-h-[400px] space-y-4 shadow-sm">
          {!qrData ? (
            <div className="text-center space-y-3">
              <div className="w-24 h-24 rounded-2xl bg-muted flex items-center justify-center mx-auto">
                <QrCode className="w-12 h-12 text-muted-foreground" />
              </div>
              <p className="font-medium text-muted-foreground">El código QR aparecerá aquí</p>
              <p className="text-sm text-muted-foreground">
                Completa el formulario y presiona &quot;Generar Código QR&quot;
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center space-y-5 w-full">
              {/* QR Code */}
              <div className="p-4 bg-white rounded-2xl shadow-lg border border-border/30">
                <QRCodeSVG
                  id="qr-code"
                  value={qrString}
                  size={220}
                  level="H"
                  includeMargin={false}
                />
              </div>

              {/* Info del QR */}
              <div className="w-full space-y-2 text-sm">
                <div className="flex justify-between py-2 border-b border-border">
                  <span className="text-muted-foreground">Visitante</span>
                  <span className="font-medium">{qrData.visitante}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-border">
                  <span className="text-muted-foreground">Unidad</span>
                  <span className="font-medium">{qrData.unidadNumero}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-border">
                  <span className="text-muted-foreground">Fecha visita</span>
                  <span className="font-medium">
                    {format(calendarDate(qrData.fechaVisita), "dd/MM/yyyy", { locale: es })}
                  </span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-muted-foreground">Emitido por</span>
                  <span className="font-medium">{qrData.propietarioNombre}</span>
                </div>
              </div>

              <Button onClick={descargarQR} variant="outline" className="w-full gap-2">
                <Download className="w-4 h-4" />
                Descargar QR
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

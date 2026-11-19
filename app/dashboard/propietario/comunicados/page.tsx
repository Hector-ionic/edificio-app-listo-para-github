import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { Megaphone, AlertCircle, Info, AlertTriangle } from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { calendarDate, storedDate, todayInBolivia } from "@/lib/dates"

const PRIORIDAD_CONFIG = {
  ALTA: { icon: AlertCircle, iconColor: "text-red-600 dark:text-red-400", cardBorder: "border-l-red-500", badgeColor: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400 border border-red-200 dark:border-red-800", label: "Alta prioridad" },
  MEDIA: { icon: AlertTriangle, iconColor: "text-amber-600 dark:text-amber-400", cardBorder: "border-l-amber-500", badgeColor: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400 border border-amber-200 dark:border-amber-800", label: "Prioridad media" },
  BAJA: { icon: Info, iconColor: "text-blue-600 dark:text-blue-400", cardBorder: "border-l-blue-500", badgeColor: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400 border border-blue-200 dark:border-blue-800", label: "Prioridad baja" },
}

export default async function ComunicadosPropietarioPage() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const comunicados = await prisma.comunicado.findMany({
    where: { activo: true, OR: [{ fechaExpiracion: null }, { fechaExpiracion: { gte: storedDate(todayInBolivia()) } }] },
    orderBy: [
      { prioridad: "desc" },
      { createdAt: "desc" }
    ]
  })

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Comunicados</h1>
        <p className="text-muted-foreground mt-1">
          Avisos e información del edificio — {comunicados.length} activo(s)
        </p>
      </div>

      {comunicados.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-12 text-center shadow-sm">
          <Megaphone className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="font-medium text-lg">Sin comunicados activos</p>
          <p className="text-sm text-muted-foreground mt-1">
            No hay comunicados publicados en este momento
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {comunicados.map(comunicado => {
            const config = PRIORIDAD_CONFIG[comunicado.prioridad]
            const Icon = config.icon

            return (
              <div
                key={comunicado.id}
                className={`rounded-2xl bg-card border border-l-4 p-6 space-y-4 shadow-sm hover:shadow-md transition-shadow ${config.cardBorder}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className={`p-2.5 rounded-xl bg-muted/50 ${config.iconColor}`}>
                      <Icon className="w-6 h-6 flex-shrink-0" />
                    </div>
                    <h2 className="font-bold text-lg">{comunicado.titulo}</h2>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className={`text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-full ${config.badgeColor}`}>
                      {config.label}
                    </span>
                  </div>
                </div>

                <p className="text-sm leading-relaxed whitespace-pre-wrap pl-8">
                  {comunicado.contenido}
                </p>

                <div className="pl-8 flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    Publicado el {format(new Date(comunicado.createdAt), "dd 'de' MMMM 'de' yyyy", { locale: es })}
                  </p>
                  {comunicado.fechaExpiracion && (
                    <p className="text-xs text-muted-foreground">
                      Vence: {format(calendarDate(comunicado.fechaExpiracion), "dd/MM/yyyy")}
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

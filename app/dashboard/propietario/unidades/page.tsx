
import { calendarDate } from "@/lib/dates"
import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { Building2, Users, Ruler, Bath, CheckCircle2 } from "lucide-react"
import { format } from "date-fns"
import { currentRentalWhere, currentOccupancy } from "@/lib/rental-period"
import { ResponsableLabels } from "@/types/inquilino"

async function getMisUnidades(userId: string) {
  const usuario = await prisma.usuario.findUnique({
    where: { id: userId },
    include: {
      propietario: {
        include: {
          unidades: {
            where: { vigente: true },
            include: { unidad: { include: { _count: { select: { alquileres: true } },
              alquileres: { where: currentRentalWhere(), select: { cantidadHabitantes: true, responsableExpensas: true, inquilino: { select: { nombres: true, apellidos: true } } } },
            } } }
          }
        }
      }
    }
  })
  return (usuario?.propietario?.unidades ?? []).map(u => ({ ...u,
    cantidadHabitantes: u.unidad.alquileres[0]?.cantidadHabitantes ?? u.cantidadHabitantes,
    unidad: { ...u.unidad, estado: currentOccupancy(u.unidad.estado, u.unidad.alquileres.length > 0, u.unidad._count.alquileres) },
  }))
}

const TIPO_LABELS: Record<string, string> = {
  DEPARTAMENTO: "Departamento simple",
  DUPLEX: "Dúplex",
  TRIPLEX: "Tríplex",
  ESTUDIO: "Garzonier",
  AREA_COMUN: "Área Común",
}

export default async function MisUnidadesPage() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const unidades = await getMisUnidades(session.user.id)

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Mis Unidades</h1>
        <p className="text-muted-foreground mt-1">
          Detalles de las unidades que te pertenecen en el edificio
        </p>
      </div>

      {unidades.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <Building2 className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-lg font-medium">Sin unidades asignadas</p>
          <p className="text-sm text-muted-foreground mt-2">
            Contacta al administrador para vincular tus unidades
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {unidades.map(({ unidad, cantidadHabitantes, fechaAdquisicion }) => (
            <div key={unidad.id} className="rounded-2xl border border-border bg-card overflow-hidden hover:shadow-md transition-shadow shadow-sm">
              {/* Header de la tarjeta */}
              <div className="bg-muted/30 dark:bg-muted/20 p-5 border-b border-border/50">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-xl font-bold">{unidad.numeroNombre}</h2>
                    <p className="text-sm text-muted-foreground">
                      {TIPO_LABELS[unidad.tipoUnidad]} · {unidad.bloque.replace("_", " ")}
                    </p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    unidad.estado === "HABITADO_PROPIETARIO"
                      ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400"
                      : unidad.estado === "ALQUILADO"
                      ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400"
                      : "bg-gray-100 text-gray-600 dark:bg-gray-800/40 dark:text-gray-400"
                  }`}>
                    {unidad.estado === "HABITADO_PROPIETARIO" ? "Habitado por propietario" :
                     unidad.estado === "ALQUILADO" ? "Alquilado" : "Desocupado"}
                  </span>
                </div>
              </div>

              {/* Body con detalles */}
              <div className="p-5 space-y-4">
                {unidad.alquileres[0] && <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm"><p className="font-medium">Inquilino actual: {unidad.alquileres[0].inquilino.nombres} {unidad.alquileres[0].inquilino.apellidos}</p><p className="text-muted-foreground mt-1">Expensas según acuerdo: {ResponsableLabels[unidad.alquileres[0].responsableExpensas]}</p></div>}
                {/* Características principales */}
                <div className="grid grid-cols-2 gap-3">
                  <DetailItem icon={Building2} label="Piso" value={unidad.piso.replace("_", " ")} />
                  <DetailItem icon={Ruler} label="Superficie" value={`${unidad.superficie} m²`} />
                  <DetailItem icon={Building2} label="Dormitorios" value={`${unidad.dormitorios} dorm.`} />
                  <DetailItem icon={Bath} label="Baños" value={`${unidad.banos} baños`} />
                  <DetailItem icon={Users} label="Habitantes" value={`${cantidadHabitantes} persona(s)`} />
                </div>

                {/* Extras */}
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                    Características adicionales
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {unidad.tieneBalcon && <Badge label="Balcón" />}
                    {unidad.tieneTerraza && <Badge label="Terraza" />}
                    {unidad.tieneParqueo && (
                      <Badge label={`Parqueo ${unidad.numeroParqueo ?? ""}`} />
                    )}
                    {unidad.tieneBaulera && (
                      <Badge label={`Baulera ${unidad.numeroBaulera ?? ""}`} />
                    )}
                    {unidad.gasDomiciliario && <Badge label="Gas domiciliario" />}
                    {!unidad.tieneBalcon && !unidad.tieneTerraza && !unidad.tieneParqueo &&
                     !unidad.tieneBaulera && !unidad.gasDomiciliario && (
                      <span className="text-xs text-muted-foreground">Sin extras registrados</span>
                    )}
                  </div>
                </div>

                {/* Medidores */}
                {(unidad.medidorAgua || unidad.medidorLuz) && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                      Medidores
                    </p>
                    <div className="space-y-1 text-sm">
                      {unidad.medidorAgua && (
                        <p className="text-muted-foreground">💧 Agua: <span className="text-foreground font-mono">{unidad.medidorAgua}</span></p>
                      )}
                      {unidad.medidorLuz && (
                        <p className="text-muted-foreground">⚡ Luz: <span className="text-foreground font-mono">{unidad.medidorLuz}</span></p>
                      )}
                    </div>
                  </div>
                )}

                {/* Fecha de adquisición */}
                <div className="pt-3 border-t border-border">
                  <p className="text-xs text-muted-foreground">
                    Propietario desde: <span className="text-foreground">
                      {format(calendarDate(fechaAdquisicion), "dd/MM/yyyy")}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function DetailItem({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium">{value}</p>
      </div>
    </div>
  )
}

function Badge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs bg-muted text-muted-foreground px-2 py-1 rounded-full">
      <CheckCircle2 className="w-3 h-3 text-green-600" />
      {label}
    </span>
  )
}

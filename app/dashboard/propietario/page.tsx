
import { todayInBolivia, calendarDate, storedDate } from "@/lib/dates"
import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import {
  Building2,
  Calendar,
  UserCheck,
  Megaphone,
  QrCode,
  ChevronRight,
  Clock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react"
import Link from "next/link"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { currentRentalWhere, currentOccupancy } from "@/lib/rental-period"
import { getResidentContext, residentRecordWhere } from "@/lib/resident-access"

async function getPropietarioData(userId: string) {
  const usuario = await prisma.usuario.findUnique({
    where: { id: userId },
    include: {
      propietario: {
        include: {
          unidades: {
            where: { vigente: true },
            include: { unidad: { include: { _count: { select: { alquileres: true } }, alquileres: { where: currentRentalWhere(), select: { id: true, cantidadHabitantes: true } } } } }
          }
        }
      }
    }
  })
  if (usuario?.propietario) usuario.propietario.unidades = usuario.propietario.unidades.map(u => ({ ...u,
    cantidadHabitantes: u.unidad.alquileres[0]?.cantidadHabitantes ?? u.cantidadHabitantes,
    unidad: { ...u.unidad, estado: currentOccupancy(u.unidad.estado, u.unidad.alquileres.length > 0, u.unidad._count.alquileres) },
  }))
  return usuario
}

async function getResumen(userId: string) {
  const context = await getResidentContext(prisma, userId)
  const records = residentRecordWhere(context)
  const [reservasPendientes, visitantesProximos, comunicadosActivos] = await Promise.all([
    prisma.reserva.count({
      where: { ...records, estado: "PENDIENTE" }
    }),
    prisma.visitante.count({
      where: {
        ...records,
        estado: "PROGRAMADA",
        fechaVisita: { gte: storedDate(todayInBolivia()) }
      }
    }),
    prisma.comunicado.count({
      where: { activo: true, OR: [{ fechaExpiracion: null }, { fechaExpiracion: { gte: storedDate(todayInBolivia()) } }] }
    })
  ])

  const proximasReservas = await prisma.reserva.findMany({
    where: {
      ...records,
      fecha: { gte: storedDate(todayInBolivia()) },
      estado: { in: ["PENDIENTE", "APROBADA"] }
    },
    include: { areaComun: true, unidad: true },
    orderBy: { fecha: "asc" },
    take: 3
  })

  const ultimosComunicados = await prisma.comunicado.findMany({
    where: { activo: true, OR: [{ fechaExpiracion: null }, { fechaExpiracion: { gte: storedDate(todayInBolivia()) } }] },
    orderBy: { createdAt: "desc" },
    take: 3
  })

  return { reservasPendientes, visitantesProximos, comunicadosActivos, proximasReservas, ultimosComunicados }
}

const ESTADO_RESERVA_STYLES = {
  PENDIENTE: { color: "text-yellow-600 bg-yellow-50 dark:bg-yellow-900/20 dark:text-yellow-400", icon: Clock, label: "Pendiente" },
  APROBADA: { color: "text-green-600 bg-green-50 dark:bg-green-900/20 dark:text-green-400", icon: CheckCircle2, label: "Aprobada" },
  RECHAZADA: { color: "text-red-600 bg-red-50 dark:bg-red-900/20 dark:text-red-400", icon: AlertCircle, label: "Rechazada" },
  CANCELADA: { color: "text-gray-500 bg-gray-50 dark:bg-gray-800/20 dark:text-gray-400", icon: AlertCircle, label: "Cancelada" },
}

export default async function PropietarioDashboardPage() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const usuario = await getPropietarioData(session.user.id)

  if (!usuario?.propietario) {
    return (
      <div className="p-8 text-center">
        <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
        <h2 className="text-xl font-semibold">Sin unidad asignada</h2>
        <p className="text-muted-foreground mt-2">
          Tu cuenta aún no tiene un propietario vinculado. Contacta al administrador.
        </p>
      </div>
    )
  }

  const propietario = usuario.propietario
  const { reservasPendientes, visitantesProximos, comunicadosActivos, proximasReservas, ultimosComunicados } =
    await getResumen(session.user.id)

  return (
    <div className="p-6 space-y-6">
      {/* Cabecera */}
      <div>
        <h1 className="text-2xl font-bold">
          Bienvenido, {propietario.nombres}
        </h1>
        <p className="text-muted-foreground mt-1">
          Resumen de tu portal — {format(new Date(), "EEEE dd 'de' MMMM, yyyy", { locale: es })}
        </p>
      </div>

      {/* Tarjetas de resumen */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          icon={Building2}
          label="Mis Unidades"
          value={propietario.unidades.length}
          href="/dashboard/propietario/unidades"
          color="bg-blue-500"
        />
        <SummaryCard
          icon={Calendar}
          label="Reservas Pendientes"
          value={reservasPendientes}
          href="/dashboard/propietario/reservas"
          color="bg-yellow-500"
        />
        <SummaryCard
          icon={UserCheck}
          label="Visitas Próximas"
          value={visitantesProximos}
          href="/dashboard/propietario/visitantes"
          color="bg-green-500"
        />
        <SummaryCard
          icon={Megaphone}
          label="Comunicados Activos"
          value={comunicadosActivos}
          href="/dashboard/propietario/comunicados"
          color="bg-purple-500"
        />
      </div>

      {/* Mis unidades */}
      <div>
        <h2 className="text-lg font-semibold mb-3">Mis Unidades</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {propietario.unidades.map(({ unidad, cantidadHabitantes, fechaAdquisicion }) => (
            <div key={unidad.id} className="rounded-2xl border border-border bg-card p-5 space-y-3 hover:shadow-md transition-shadow shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold text-base">{unidad.numeroNombre}</p>
                  <p className="text-xs text-muted-foreground">
                    {unidad.bloque.replace("_", " ")} · {unidad.piso.replace("_", " ")}
                  </p>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                  unidad.estado === "HABITADO_PROPIETARIO"
                    ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                    : unidad.estado === "ALQUILADO"
                    ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                    : "bg-gray-100 text-gray-600 dark:bg-gray-800/30 dark:text-gray-400"
                }`}>
                  {unidad.estado === "HABITADO_PROPIETARIO" ? "Habitado" :
                   unidad.estado === "ALQUILADO" ? "Alquilado" : "Desocupado"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                <span>🛏 {unidad.dormitorios} dorm.</span>
                <span>🚿 {unidad.banos} baños</span>
                <span>📐 {unidad.superficie} m²</span>
                <span>👥 {cantidadHabitantes} hab.</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Adquirido: {format(calendarDate(fechaAdquisicion), "dd/MM/yyyy")}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Próximas reservas */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold">Próximas Reservas</h2>
            <Link href="/dashboard/propietario/reservas" className="text-sm text-primary hover:underline">
              Ver todas
            </Link>
          </div>
          {proximasReservas.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-6 text-center text-muted-foreground text-sm">
              No tienes reservas próximas.{" "}
              <Link href="/dashboard/propietario/reservas" className="text-primary hover:underline">
                Crear una reserva
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {proximasReservas.map(reserva => {
                const estilo = ESTADO_RESERVA_STYLES[reserva.estado]
                const Icon = estilo.icon
                return (
                  <div key={reserva.id} className="rounded-2xl border border-border bg-card p-4 flex items-center gap-4 shadow-sm">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${estilo.color}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{reserva.areaComun.nombre}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(calendarDate(reserva.fecha), "dd/MM/yyyy")} · {reserva.horaInicio} - {reserva.horaFin}
                      </p>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${estilo.color}`}>
                      {estilo.label}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Comunicados recientes */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold">Comunicados Recientes</h2>
            <Link href="/dashboard/propietario/comunicados" className="text-sm text-primary hover:underline">
              Ver todos
            </Link>
          </div>
          {ultimosComunicados.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-6 text-center text-muted-foreground text-sm">
              No hay comunicados activos.
            </div>
          ) : (
            <div className="space-y-3">
              {ultimosComunicados.map(comunicado => (
                <div key={comunicado.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-sm">{comunicado.titulo}</p>
                    <span className={`text-xs px-2 py-0.5 rounded-full flex-shrink-0 font-medium ${
                      comunicado.prioridad === "ALTA"
                        ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                        : comunicado.prioridad === "MEDIA"
                        ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
                        : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                    }`}>
                      {comunicado.prioridad}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                    {comunicado.contenido}
                  </p>
                  <p className="text-xs text-muted-foreground mt-2">
                    {format(new Date(comunicado.createdAt), "dd/MM/yyyy")}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Acceso rápido al QR */}
      <div className="rounded-xl border border-border bg-gradient-to-r from-primary/5 to-primary/10 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold flex items-center gap-2">
              <QrCode className="w-5 h-5 text-primary" />
              Código QR de Acceso
            </h3>
            <p className="text-sm text-muted-foreground mt-1">
              Genera un QR para autorizar el ingreso de tus visitantes
            </p>
          </div>
          <Link
            href="/dashboard/propietario/qr"
            className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            Generar QR
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  )
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  href,
  color,
}: {
  icon: React.ElementType
  label: string
  value: number
  href: string
  color: string
}) {
  return (
    <Link href={href} className="block">
      <div className="rounded-xl border border-border bg-card p-5 hover:shadow-md transition-all group">
        <div className="flex items-center gap-4">
          <div className={`w-11 h-11 rounded-xl ${color} flex items-center justify-center flex-shrink-0`}>
            <Icon className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        </div>
      </div>
    </Link>
  )
}

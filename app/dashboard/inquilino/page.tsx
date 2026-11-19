import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getResidentContext, residentRecordWhere } from "@/lib/resident-access"
import { redirect } from "next/navigation"
import { storedDate, todayInBolivia } from "@/lib/dates"
import Link from "next/link"
import { Building2, ReceiptText, CalendarDays, UserRoundCheck, Megaphone, QrCode } from "lucide-react"

export default async function InquilinoPage() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const context = await getResidentContext(prisma, session.user.id)
  const [units, reservations, visits, notices] = await Promise.all([
    prisma.unidad.findMany({ where: { id: { in: context.units.map(u => u.unidadId) } }, select: { id: true, numeroNombre: true } }),
    prisma.reserva.count({ where: { ...residentRecordWhere(context), estado: "PENDIENTE" } }),
    prisma.visitante.count({ where: { ...residentRecordWhere(context), estado: "PROGRAMADA", fechaVisita: { gte: storedDate(todayInBolivia()) } } }),
    prisma.comunicado.count({ where: { activo: true, OR: [{ fechaExpiracion: null }, { fechaExpiracion: { gte: storedDate(todayInBolivia()) } }] } }),
  ])
  const links = [
    { href: "unidades", title: "Mi departamento", text: units.map(u => u.numeroNombre).join(", ") || "Sin asignación", icon: Building2, color: "bg-blue-500" },
    { href: "finanzas", title: "Expensas y comprobantes", text: "Consulta el cálculo mensual y conserva tu comprobante", icon: ReceiptText, color: "bg-emerald-500" },
    { href: "reservas", title: "Reservas", text: `${reservations} pendientes`, icon: CalendarDays, color: "bg-amber-500" },
    { href: "visitantes", title: "Mis visitas", text: `${visits} programadas`, icon: UserRoundCheck, color: "bg-cyan-500" },
    { href: "comunicados", title: "Comunicados", text: `${notices} publicados`, icon: Megaphone, color: "bg-violet-500" },
    { href: "qr", title: "Autorizar visita", text: "Genera una autorización QR dentro de tu alquiler", icon: QrCode, color: "bg-teal-500" },
  ]
  return <div className="space-y-6 p-6"><div><p className="text-sm font-semibold text-primary">Portal del inquilino</p><h1 className="mt-1 text-3xl font-bold">Bienvenido, {session.user.name}</h1><p className="mt-2 text-muted-foreground">Consulta tu departamento, las expensas y los servicios del edificio durante tu alquiler vigente.</p></div><div className="rounded-xl border bg-accent/40 p-4 text-sm">El sistema informa el cálculo de expensas. Para atender el importe, acércate a administración y después sube el comprobante para tu registro histórico.</div><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{links.map(item => <Link key={item.href} href={`/dashboard/inquilino/${item.href}`} className="rounded-2xl border bg-card p-5 shadow-sm hover:shadow-md transition-shadow"><div className={`${item.color} flex h-11 w-11 items-center justify-center rounded-xl text-white`}><item.icon className="h-5 w-5" /></div><h2 className="font-semibold mt-4">{item.title}</h2><p className="text-sm text-muted-foreground mt-2">{item.text}</p></Link>)}</div></div>
}

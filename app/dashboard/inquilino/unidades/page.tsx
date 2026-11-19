import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getResidentContext } from "@/lib/resident-access"
import { redirect } from "next/navigation"
import { dateKey } from "@/lib/dates"
import { ResponsableLabels } from "@/types/inquilino"
import { House, Droplets, CalendarDays, UsersRound } from "lucide-react"

export default async function DepartamentoAlquiladoPage() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const context = await getResidentContext(prisma, session.user.id)
  const rentals = await prisma.alquiler.findMany({ where: { id: { in: context.units.map(u => u.alquilerId!) } }, include: { unidad: true } })
  return <div className="space-y-6 p-6"><div><h1 className="text-2xl font-bold">Mi departamento</h1><p className="text-muted-foreground mt-1">Datos de la ocupación registrada por administración.</p></div><div className="grid gap-6 md:grid-cols-2">{rentals.map(r => <article className="rounded-2xl border bg-card p-6 space-y-4 shadow-sm" key={r.id}><h2 className="text-xl font-bold flex items-center gap-2"><House className="text-primary" />{r.unidad.numeroNombre}</h2><p className="text-sm text-muted-foreground">{r.unidad.bloque.replaceAll("_", " ")} · {r.unidad.piso.replaceAll("_", " ")} · {r.unidad.superficie} m²</p><dl className="space-y-3 text-sm"><div><dt className="flex gap-2 text-muted-foreground"><CalendarDays className="h-4 w-4" />Período de alquiler</dt><dd className="mt-1">Desde {dateKey(r.fechaInicio)}{r.fechaFin ? ` hasta el día anterior a ${dateKey(r.fechaFin)}` : " · sin fecha de salida registrada"}</dd></div><div><dt className="flex gap-2 text-muted-foreground"><UsersRound className="h-4 w-4" />Habitantes</dt><dd className="mt-1">{r.cantidadHabitantes}</dd></div><div><dt className="text-muted-foreground">Expensas según acuerdo</dt><dd className="mt-1">{ResponsableLabels[r.responsableExpensas]}</dd>{r.acuerdoExpensas && <dd className="mt-1 whitespace-pre-wrap">{r.acuerdoExpensas}</dd>}</div><div><dt className="flex gap-2 text-muted-foreground"><Droplets className="h-4 w-4" />Medidor interno de agua</dt><dd className="mt-1">{r.unidad.medidorAgua || "Número pendiente de registrar"}</dd><dd className="text-xs text-muted-foreground mt-1">Su lectura acumula m³. La diferencia entre dos lecturas indica el consumo del período; el importe se distribuye a partir de la factura general.</dd></div></dl></article>)}</div></div>
}

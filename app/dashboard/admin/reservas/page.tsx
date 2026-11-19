import { Metadata } from "next"
import ReservasClient from "@/components/reservas/ReservasClient"

export const metadata: Metadata = {
  title: "Reservas",
  description: "Gestión de reservas de áreas comunes",
}

export default function ReservasPage() {
  return (
    <div className="flex-1 space-y-4 p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <h2 className="text-3xl font-bold tracking-tight">Reservas</h2>
      </div>
      <div className="hidden h-full flex-1 flex-col space-y-8 md:flex">
        <ReservasClient />
      </div>
    </div>
  )
}

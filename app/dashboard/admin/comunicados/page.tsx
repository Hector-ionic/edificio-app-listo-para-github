import { Metadata } from "next"
import ComunicadosClient from "@/components/comunicados/ComunicadosClient"

export const metadata: Metadata = {
  title: "Comunicados",
  description: "Gestión de comunicados y noticias del edificio",
}

export default function ComunicadosPage() {
  return (
    <div className="flex-1 space-y-4 p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <h2 className="text-3xl font-bold tracking-tight">Comunicados</h2>
      </div>
      <ComunicadosClient />
    </div>
  )
}

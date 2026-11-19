import { Metadata } from "next"
import AccesoClient from "@/components/acceso/AccesoClient"

export const metadata: Metadata = {
  title: "Control de Acceso",
  description: "Registro de visitantes y control de portería",
}

export default function AccesoPage() {
  return (
    <div className="flex-1 space-y-4 p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <h2 className="text-3xl font-bold tracking-tight">Control de Portería</h2>
      </div>
      <AccesoClient />
    </div>
  )
}

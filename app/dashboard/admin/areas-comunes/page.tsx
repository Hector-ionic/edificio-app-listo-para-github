import { Metadata } from "next"
import { AreasComunesClient } from "@/components/areas-comunes/AreasComunesClient"

export const metadata: Metadata = {
  title: "Áreas Comunes | Admin",
  description: "Gestión de áreas comunes",
}

export default function AreasComunesPage() {
  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <AreasComunesClient />
    </div>
  )
}

import { Metadata } from "next"
import { UsuariosClient } from "@/components/usuarios/UsuariosClient"

export const metadata: Metadata = {
  title: "Usuarios | Admin",
  description: "Gestión de usuarios y roles",
}

export default function UsuariosPage() {
  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <UsuariosClient />
    </div>
  )
}

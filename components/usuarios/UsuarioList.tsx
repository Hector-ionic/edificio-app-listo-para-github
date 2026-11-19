"use client"

import { useState } from "react"
import { normalizeRole } from "@/lib/roles"
import { Trash2, Edit, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { DataTable, type Column } from "@/components/ui/data-table"

interface Rol {
  id: string
  nombre: string
  descripcion: string | null
}

interface Usuario {
  id: string
  nombres: string
  apellidos: string
  email: string
  rolId: string
  rol: Rol
  propietarioId: string | null
  inquilinoId: string | null
  propietario?: { nombres: string; apellidos: string } | null
  inquilino?: { nombres: string; apellidos: string } | null
  activo: boolean
  createdAt: string
}

interface UsuarioListProps {
  usuarios: Usuario[]
  onEdit: (usuario: Usuario) => void
  onDelete: (id: string) => void
  onCreate: () => void
  isLoading?: boolean
}

export function UsuarioList({
  usuarios,
  onEdit,
  onDelete,
  onCreate,
  isLoading = false,
}: UsuarioListProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const handleDelete = async (id: string) => {
    if (confirm("¿Está seguro de eliminar este usuario?")) {
      setDeletingId(id)
      await onDelete(id)
      setDeletingId(null)
    }
  }

  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="flex justify-center items-center h-32">
          <p className="text-muted-foreground">Cargando usuarios...</p>
        </div>
      </Card>
    )
  }

  const columns: Column<Usuario>[] = [
    {
      header: "Nombre Completo",
      className: "font-medium",
      cell: (u) => `${u.nombres} ${u.apellidos}`,
    },
    {
      header: "Email",
      accessorKey: "email",
    },
    {
      header: "Rol",
      cell: (u) => <Badge variant="outline">{normalizeRole(u.rol.nombre) || u.rol.nombre}</Badge>,
    },
    {
      header: "Perfil residente vinculado",
      cell: (u) => u.inquilino
        ? `Inquilino: ${u.inquilino.nombres} ${u.inquilino.apellidos}`
        : u.propietario ? `Propietario: ${u.propietario.nombres} ${u.propietario.apellidos}`
        : ["Propietario", "Inquilino"].includes(normalizeRole(u.rol.nombre) || "") ? "Sin perfil vinculado" : "Cuenta de personal",
    },
    {
      header: "Estado",
      cell: (u) => (
        <Badge variant={u.activo ? "default" : "secondary"}>
          {u.activo ? "Activo" : "Inactivo"}
        </Badge>
      ),
    },
    {
      header: "Acciones",
      className: "text-right",
      cell: (u) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => onEdit(u)}
            title="Editar"
          >
            <Edit className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => handleDelete(u.id)}
            disabled={deletingId === u.id}
            title="Eliminar"
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Gestión de Usuarios</h2>
          <p className="text-muted-foreground">
            Total de usuarios: {usuarios.length}
          </p>
        </div>
        <Button onClick={onCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nuevo Usuario
        </Button>
      </div>

      <DataTable
        data={usuarios}
        columns={columns}
        searchKey={(u) => `${u.nombres} ${u.apellidos} ${u.email}`}
        searchPlaceholder="Buscar por nombre o email..."
        emptyMessage={
          <div className="flex flex-col items-center py-8">
            <p className="text-muted-foreground mb-4">No hay usuarios registrados</p>
            {usuarios.length === 0 && (
              <Button variant="link" onClick={onCreate}>
                Crear el primer usuario
              </Button>
            )}
          </div>
        }
      />
    </div>
  )
}

"use client"

import { useState, useEffect, useCallback } from "react"
import { UsuarioForm } from "./UsuarioForm"
import { UsuarioList } from "./UsuarioList"
import { useToast } from "@/hooks/use-toast"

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
  activo: boolean
  createdAt: string
}

export function UsuariosClient() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [roles, setRoles] = useState<Rol[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingUsuario, setEditingUsuario] = useState<Usuario | undefined>()
  const { toast } = useToast()

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true)
      const [usersRes, rolesRes] = await Promise.all([
        fetch("/api/usuarios"),
        fetch("/api/roles"),
      ])

      if (!usersRes.ok || !rolesRes.ok) throw new Error("Error al obtener datos")

      const [usersData, rolesData] = await Promise.all([
        usersRes.json(),
        rolesRes.json(),
      ])

      setUsuarios(usersData)
      setRoles(rolesData)
    } catch {
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudieron cargar los datos.",
      })
    } finally {
      setIsLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void fetchData()
  }, [fetchData])

  const handleCreate = () => {
    setEditingUsuario(undefined)
    setIsFormOpen(true)
  }

  const handleEdit = (usuario: Usuario) => {
    setEditingUsuario(usuario)
    setIsFormOpen(true)
  }

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/usuarios/${id}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Error al eliminar")

      setUsuarios(usuarios.filter((u) => u.id !== id))
      toast({
        title: "Éxito",
        description: "Usuario eliminado correctamente.",
      })
    } catch {
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo eliminar el usuario.",
      })
    }
  }

  const handleFormSuccess = () => {
    setIsFormOpen(false)
    fetchData()
  }

  if (isFormOpen) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-bold">
          {editingUsuario ? "Editar Usuario" : "Nuevo Usuario"}
        </h2>
        <UsuarioForm
          usuario={editingUsuario}
          roles={roles}
          onSuccess={handleFormSuccess}
          onCancel={() => setIsFormOpen(false)}
        />
      </div>
    )
  }

  return (
    <UsuarioList
      usuarios={usuarios}
      onEdit={handleEdit}
      onDelete={handleDelete}
      onCreate={handleCreate}
      isLoading={isLoading}
    />
  )
}

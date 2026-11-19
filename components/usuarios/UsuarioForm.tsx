"use client"

import { useForm } from "react-hook-form"
import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { normalizeRole } from "@/lib/roles"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Card } from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"
import { PasswordSchema } from "@/types/usuario"

const UsuarioSchema = z.object({
  nombres: z.string().min(1, "Los nombres son requeridos"),
  apellidos: z.string().min(1, "Los apellidos son requeridos"),
  email: z.string().email("El email no es válido"),
  password: PasswordSchema.or(z.literal("")),
  rolId: z.string().min(1, "El rol es requerido"),
  propietarioId: z.string().optional(),
  inquilinoId: z.string().optional(),
  activo: z.boolean().default(true),
})

type UsuarioFormData = z.infer<typeof UsuarioSchema>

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
  activo: boolean
  propietarioId?: string | null
  inquilinoId?: string | null
}

interface UsuarioFormProps {
  usuario?: Usuario
  roles: Rol[]
  onSuccess: () => void
  onCancel: () => void
}

export function UsuarioForm({ usuario, roles, onSuccess, onCancel }: UsuarioFormProps) {
  const { toast } = useToast()

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof UsuarioSchema>, unknown, UsuarioFormData>({
    resolver: zodResolver(UsuarioSchema),
    defaultValues: usuario
      ? {
          nombres: usuario.nombres,
          apellidos: usuario.apellidos,
          email: usuario.email,
          password: "",
          rolId: usuario.rolId,
          activo: usuario.activo,
          propietarioId: usuario.propietarioId || "",
          inquilinoId: usuario.inquilinoId || "",
        }
      : {
          nombres: "",
          apellidos: "",
          email: "",
          password: "",
          rolId: "",
          activo: true,
          propietarioId: "",
          inquilinoId: "",
        },
  })

  const selectedRole = normalizeRole(roles.find(role => role.id === watch("rolId"))?.nombre)
  const profiles = useQuery<{ id: string; nombres: string; apellidos: string; activo?: boolean; usuario?: { id: string } | null }[]>({
    queryKey: ["perfiles-usuario", selectedRole], enabled: selectedRole === "Propietario" || selectedRole === "Inquilino",
    queryFn: async () => {
      const response = await fetch(selectedRole === "Inquilino" ? "/api/inquilinos" : "/api/propietarios")
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "No se pudieron cargar los perfiles residentes")
      return data
    },
  })

  const onSubmit = async (data: UsuarioFormData) => {
    try {
      // Si es edición y no se proporcionó password, lo removemos
      const payload: Omit<UsuarioFormData, "password" | "propietarioId" | "inquilinoId"> & { password?: string; propietarioId: string | null; inquilinoId: string | null } = {
        ...data, propietarioId: selectedRole === "Propietario" ? data.propietarioId || null : null,
        inquilinoId: selectedRole === "Inquilino" ? data.inquilinoId || null : null,
      }
      if (selectedRole === "Inquilino" && !payload.inquilinoId) throw new Error("Selecciona un inquilino registrado")
      if (selectedRole === "Propietario" && !payload.propietarioId) throw new Error("Selecciona un propietario registrado")
      if (usuario && !payload.password) {
        delete payload.password
      }

      const url = usuario ? `/api/usuarios/${usuario.id}` : "/api/usuarios"
      const method = usuario ? "PUT" : "POST"

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const errorData = await res.json()
        throw new Error(errorData.error || "Error al guardar")
      }

      toast({
        title: "Éxito",
        description: `Usuario ${usuario ? "actualizado" : "creado"} correctamente.`,
      })
      onSuccess()
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudo guardar el usuario.",
      })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4">Datos del Usuario</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="nombres">
              Nombres <span className="text-red-500">*</span>
            </Label>
            <Input id="nombres" {...register("nombres")} aria-invalid={!!errors.nombres} />
            {errors.nombres && (
              <p className="text-sm text-destructive">{errors.nombres.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="apellidos">
              Apellidos <span className="text-red-500">*</span>
            </Label>
            <Input id="apellidos" {...register("apellidos")} aria-invalid={!!errors.apellidos} />
            {errors.apellidos && (
              <p className="text-sm text-destructive">{errors.apellidos.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">
              Email <span className="text-red-500">*</span>
            </Label>
            <Input id="email" type="email" {...register("email")} aria-invalid={!!errors.email} />
            {errors.email && (
              <p className="text-sm text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">
              Contraseña {usuario ? "(dejar vacío para no cambiar)" : ""}{" "}
              {!usuario && <span className="text-red-500">*</span>}
            </Label>
            <Input
              id="password"
              type="password"
              {...register("password")}
              aria-invalid={!!errors.password}
              placeholder={usuario ? "••••••••" : "Mínimo 8 caracteres"}
            />
            {errors.password && (
              <p className="text-sm text-destructive">{errors.password.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="rolId">
              Rol <span className="text-red-500">*</span>
            </Label>
            <Select id="rolId" {...register("rolId")}>
              <option value="">Seleccionar rol...</option>
              {roles.map((rol) => (
                <option key={rol.id} value={rol.id}>
                  {rol.nombre}
                </option>
              ))}
            </Select>
            {errors.rolId && (
              <p className="text-sm text-destructive">{errors.rolId.message}</p>
            )}
          </div>

          <div className="flex items-center space-x-2 pt-8">
            <Checkbox id="activo" {...register("activo")} defaultChecked={usuario ? usuario.activo : true} />
            <Label htmlFor="activo" className="cursor-pointer">
              Usuario Activo
            </Label>
          </div>
          {(selectedRole === "Inquilino" || selectedRole === "Propietario") && <div className="space-y-2 md:col-span-2"><Label htmlFor="perfilResidente">{selectedRole === "Inquilino" ? "Inquilino vinculado" : "Propietario vinculado"}</Label><Select id="perfilResidente" {...register(selectedRole === "Inquilino" ? "inquilinoId" : "propietarioId")} required disabled={profiles.isPending}><option value="">Selecciona una persona registrada</option>{(profiles.data || []).filter(profile => profile.activo !== false && (!profile.usuario || profile.usuario.id === usuario?.id)).map(profile => <option key={profile.id} value={profile.id}>{profile.apellidos}, {profile.nombres}</option>)}</Select>{profiles.error && <p role="alert" className="text-sm text-destructive">{profiles.error.message}</p>}<p className="text-xs text-muted-foreground">Registrar una persona en <Link className="text-primary underline" href={selectedRole === "Inquilino" ? "/dashboard/admin/inquilinos" : "/dashboard/admin/propietarios"}>{selectedRole === "Inquilino" ? "Inquilinos" : "Propietarios"}</Link> crea su cuenta automáticamente. Aquí se vinculan perfiles sin cuenta o se edita la cuenta existente.</p></div>}
        </div>
      </Card>

      <div className="flex justify-end gap-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Guardando..." : usuario ? "Actualizar" : "Crear"}
        </Button>
      </div>
    </form>
  )
}

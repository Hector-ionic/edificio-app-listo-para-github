"use client"

import { z } from "zod"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import {
  AreaComunSchema,
  type AreaComunFormData,
  type AreaComun,
} from "@/types/area-comun"
import { Card } from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"

interface AreaComunFormProps {
  areaComun?: AreaComun
  onSuccess: () => void
  onCancel: () => void
}

export function AreaComunForm({ areaComun, onSuccess, onCancel }: AreaComunFormProps) {
  const { toast } = useToast()
  
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof AreaComunSchema>, unknown, AreaComunFormData>({
    resolver: zodResolver(AreaComunSchema),
    defaultValues: areaComun
      ? {
          nombre: areaComun.nombre,
          descripcion: areaComun.descripcion ?? "",
          capacidadMax: areaComun.capacidadMax,
          horaInicio: areaComun.horaInicio,
          horaFin: areaComun.horaFin,
          activa: areaComun.activa,
        }
      : {
          nombre: "",
          descripcion: "",
          capacidadMax: 10,
          horaInicio: "08:00",
          horaFin: "22:00",
          activa: true,
        },
  })

  const onSubmit = async (data: AreaComunFormData) => {
    try {
      const url = areaComun 
        ? `/api/areas-comunes/${areaComun.id}` 
        : "/api/areas-comunes"
      const method = areaComun ? "PUT" : "POST"

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      })

      if (!res.ok) {
        throw new Error("Error al guardar")
      }

      toast({
        title: "Éxito",
        description: `Área común ${areaComun ? "actualizada" : "creada"} correctamente.`,
      })
      onSuccess()
    } catch {
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo guardar el área común.",
      })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <Card className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="nombre">
              Nombre <span className="text-red-500">*</span>
            </Label>
            <Input
              id="nombre"
              {...register("nombre")}
              aria-invalid={!!errors.nombre}
            />
            {errors.nombre && (
              <p className="text-sm text-destructive">
                {errors.nombre.message}
              </p>
            )}
          </div>

          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="descripcion">Descripción</Label>
            <Textarea
              id="descripcion"
              {...register("descripcion")}
              aria-invalid={!!errors.descripcion}
            />
            {errors.descripcion && (
              <p className="text-sm text-destructive">
                {errors.descripcion.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="capacidadMax">
              Capacidad Máxima <span className="text-red-500">*</span>
            </Label>
            <Input
              id="capacidadMax"
              type="number"
              {...register("capacidadMax")}
              aria-invalid={!!errors.capacidadMax}
            />
            {errors.capacidadMax && (
              <p className="text-sm text-destructive">
                {errors.capacidadMax.message}
              </p>
            )}
          </div>

          <div className="flex items-center space-x-2 pt-8">
            <Checkbox id="activa" {...register("activa")} defaultChecked={areaComun ? areaComun.activa : true} />
            <Label htmlFor="activa" className="cursor-pointer">
              Área Activa (Disponible para reservas)
            </Label>
          </div>

          <div className="space-y-2">
            <Label htmlFor="horaInicio">
              Hora Inicio (HH:MM) <span className="text-red-500">*</span>
            </Label>
            <Input
              id="horaInicio"
              type="time"
              {...register("horaInicio")}
              aria-invalid={!!errors.horaInicio}
            />
            {errors.horaInicio && (
              <p className="text-sm text-destructive">
                {errors.horaInicio.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="horaFin">
              Hora Fin (HH:MM) <span className="text-red-500">*</span>
            </Label>
            <Input
              id="horaFin"
              type="time"
              {...register("horaFin")}
              aria-invalid={!!errors.horaFin}
            />
            {errors.horaFin && (
              <p className="text-sm text-destructive">
                {errors.horaFin.message}
              </p>
            )}
          </div>
        </div>
      </Card>

      <div className="flex justify-end gap-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Guardando..." : areaComun ? "Actualizar" : "Crear"}
        </Button>
      </div>
    </form>
  )
}

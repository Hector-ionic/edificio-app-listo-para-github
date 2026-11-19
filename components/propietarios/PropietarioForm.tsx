"use client"

import { z } from "zod"

import { useForm, useFieldArray, type SubmitHandler } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Card } from "@/components/ui/card"
import {
  PropietarioSchema,
  type PropietarioFormData,
  type Propietario,
  GeneroLabels,
} from "@/types/propietario"
import { useUnidades } from "@/hooks/useUnidades"
import { BloqueLabels, PisoLabels, TipoUnidadLabels } from "@/types/unidad"

interface PropietarioFormProps {
  propietario?: Propietario
  onSubmit: (data: PropietarioFormData) => Promise<void>
  onCancel?: () => void
}

export function PropietarioForm({
  propietario,
  onSubmit,
  onCancel,
}: PropietarioFormProps) {
  const { unidades } = useUnidades()

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof PropietarioSchema>, unknown, PropietarioFormData>({
    resolver: zodResolver(PropietarioSchema),
    defaultValues: propietario
      ? {
          nombres: propietario.nombres,
          apellidos: propietario.apellidos,
          documentoIdentidad: propietario.documentoIdentidad,
          genero: propietario.genero,
          telefono: propietario.telefono,
          tieneWhatsapp: propietario.tieneWhatsapp,
          email: propietario.email ?? "",
          unidades: propietario.unidades.map((u) => ({
            unidadId: u.unidadId,
            cantidadHabitantes: u.cantidadHabitantes,
            fechaAdquisicion: u.fechaAdquisicion.split("T")[0],
          })),
        }
      : {
          nombres: "",
          apellidos: "",
          documentoIdentidad: "",
          genero: "MASCULINO",
          telefono: "",
          tieneWhatsapp: false,
          email: "",
          unidades: [],
        },
  })

  const { fields, append, remove } = useFieldArray({
    control,
    name: "unidades",
  })

  return (
    <form onSubmit={handleSubmit(onSubmit as SubmitHandler<PropietarioFormData>)} className="space-y-6">
      {/* Datos Personales */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4">Datos Personales</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="space-y-2"><Label htmlFor="email">Correo electrónico (opcional)</Label><Input id="email" type="email" {...register("email")} />{errors.email && <p className="text-destructive text-sm">{errors.email.message}</p>}</div>
          {/* Nombres */}
          <div className="space-y-2">
            <Label htmlFor="nombres">
              Nombres <span className="text-red-500">*</span>
            </Label>
            <Input
              id="nombres"
              {...register("nombres")}
              placeholder="Ej: Juan Carlos"
              aria-invalid={!!errors.nombres}
            />
            {errors.nombres && (
              <p className="text-sm text-destructive">{errors.nombres.message}</p>
            )}
          </div>

          {/* Apellidos */}
          <div className="space-y-2">
            <Label htmlFor="apellidos">
              Apellidos <span className="text-red-500">*</span>
            </Label>
            <Input
              id="apellidos"
              {...register("apellidos")}
              placeholder="Ej: García López"
              aria-invalid={!!errors.apellidos}
            />
            {errors.apellidos && (
              <p className="text-sm text-destructive">
                {errors.apellidos.message}
              </p>
            )}
          </div>

          {/* Documento de Identidad */}
          <div className="space-y-2">
            <Label htmlFor="documentoIdentidad">
              Documento de Identidad <span className="text-red-500">*</span>
            </Label>
            <Input
              id="documentoIdentidad"
              {...register("documentoIdentidad")}
              placeholder="CI / Pasaporte"
              aria-invalid={!!errors.documentoIdentidad}
            />
            {errors.documentoIdentidad && (
              <p className="text-sm text-destructive">
                {errors.documentoIdentidad.message}
              </p>
            )}
          </div>

          {/* Género */}
          <div className="space-y-2">
            <Label htmlFor="genero">
              Género <span className="text-red-500">*</span>
            </Label>
            <Select id="genero" {...register("genero")}>
              {Object.entries(GeneroLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            {errors.genero && (
              <p className="text-sm text-destructive">{errors.genero.message}</p>
            )}
          </div>

          {/* Teléfono */}
          <div className="space-y-2">
            <Label htmlFor="telefono">
              Número Telefónico <span className="text-red-500">*</span>
            </Label>
            <Input
              id="telefono"
              {...register("telefono")}
              placeholder="Ej: +591 70000000"
              aria-invalid={!!errors.telefono}
            />
            {errors.telefono && (
              <p className="text-sm text-destructive">
                {errors.telefono.message}
              </p>
            )}
          </div>

          {/* Tiene WhatsApp */}
          <div className="flex items-center space-x-3 pt-6">
            <Checkbox
              id="tieneWhatsapp"
              {...register("tieneWhatsapp")}
            />
            <Label htmlFor="tieneWhatsapp" className="cursor-pointer flex items-center gap-2">
              <span className="text-green-600 font-medium">WhatsApp</span>
              <span className="text-muted-foreground text-sm">
                (el número tiene WhatsApp)
              </span>
            </Label>
          </div>
        </div>
      </Card>

      {/* Unidades Asignadas */}
      <Card className="p-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-lg font-semibold">Unidades Asignadas</h3>
            <p className="text-sm text-muted-foreground">
              Puedes registrar al comprador sin unidades y luego realizar la transferencia en Historial de propiedad.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              append({ unidadId: "", cantidadHabitantes: 1, fechaAdquisicion: "" })
            }
          >
            <Plus className="h-4 w-4 mr-1" />
            Agregar Unidad
          </Button>
        </div>

        {errors.unidades && !Array.isArray(errors.unidades) && (
          <p className="text-sm text-destructive mb-3">
            {errors.unidades.message}
          </p>
        )}

        <div className="space-y-4">
          {fields.map((field, index) => (
            <div
              key={field.id}
              className="border rounded-lg p-4 relative bg-muted/20"
            >
              {fields.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="absolute top-3 right-3"
                  onClick={() => remove(index)}
                  title="Quitar unidad"
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Unidad */}
                <div className="space-y-2">
                  <Label htmlFor={`unidades.${index}.unidadId`}>
                    Unidad / Departamento <span className="text-red-500">*</span>
                  </Label>
                  <Select
                    id={`unidades.${index}.unidadId`}
                    {...register(`unidades.${index}.unidadId`)}
                  >
                    <option value="">— Seleccione —</option>
                    {unidades.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.numeroNombre} — {BloqueLabels[u.bloque]},{" "}
                        {PisoLabels[u.piso]} ({TipoUnidadLabels[u.tipoUnidad]})
                      </option>
                    ))}
                  </Select>
                  {errors.unidades?.[index]?.unidadId && (
                    <p className="text-sm text-destructive">
                      {errors.unidades[index].unidadId?.message}
                    </p>
                  )}
                </div>

                {/* Cantidad de Habitantes */}
                <div className="space-y-2">
                  <Label htmlFor={`unidades.${index}.cantidadHabitantes`}>
                    Cantidad de Habitantes
                  </Label>
                  <Input
                    id={`unidades.${index}.cantidadHabitantes`}
                    type="number"
                    min={0}
                    {...register(`unidades.${index}.cantidadHabitantes`)}
                  />
                  {errors.unidades?.[index]?.cantidadHabitantes && (
                    <p className="text-sm text-destructive">
                      {errors.unidades[index].cantidadHabitantes?.message}
                    </p>
                  )}
                </div>

                {/* Fecha de Adquisición */}
                <div className="space-y-2">
                  <Label htmlFor={`unidades.${index}.fechaAdquisicion`}>
                    Fecha de Compra/Adquisición <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id={`unidades.${index}.fechaAdquisicion`}
                    type="date"
                    {...register(`unidades.${index}.fechaAdquisicion`)}
                  />
                  {errors.unidades?.[index]?.fechaAdquisicion && (
                    <p className="text-sm text-destructive">
                      {errors.unidades[index].fechaAdquisicion?.message}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Botones */}
      <div className="flex justify-end gap-4">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancelar
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? "Guardando..."
            : propietario
            ? "Actualizar"
            : "Registrar Propietario"}
        </Button>
      </div>
    </form>
  )
}

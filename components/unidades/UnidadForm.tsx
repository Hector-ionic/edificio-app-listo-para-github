"use client"

import { z } from "zod"

import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import {
  UnidadSchema,
  type UnidadFormData,
  BloqueLabels,
  PisoLabels,
  TipoUnidadLabels,
  EstadoUnidadLabels,
  type Unidad,
} from "@/types/unidad"
import { Card } from "@/components/ui/card"

interface UnidadFormProps {
  unidad?: Unidad
  onSubmit: (data: UnidadFormData) => Promise<void>
  onCancel?: () => void
}

export function UnidadForm({ unidad, onSubmit, onCancel }: UnidadFormProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof UnidadSchema>, unknown, UnidadFormData>({
    resolver: zodResolver(UnidadSchema),
    defaultValues: unidad || {
      numeroNombre: "",
      bloque: "BLOQUE_A",
      piso: "PLANTA_BAJA",
      tipoUnidad: "DEPARTAMENTO",
      superficie: 0,
      dormitorios: 0,
      banos: 0,
      tieneBalcon: false,
      tieneTerraza: false,
      tieneParqueo: false,
      numeroParqueo: "",
      tieneBaulera: false,
      numeroBaulera: "",
      estado: "DESOCUPADO",
      medidorAgua: "",
      medidorLuz: "",
      gasDomiciliario: false,
    },
  })

  const tieneParqueo = useWatch({ control, name: "tieneParqueo" })
  const tieneBaulera = useWatch({ control, name: "tieneBaulera" })

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4">Información Básica</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Número o Nombre */}
          <div className="space-y-2">
            <Label htmlFor="numeroNombre">
              Número o Nombre <span className="text-red-500">*</span>
            </Label>
            <Input
              id="numeroNombre"
              {...register("numeroNombre")}
              aria-invalid={!!errors.numeroNombre}
            />
            {errors.numeroNombre && (
              <p className="text-sm text-destructive">
                {errors.numeroNombre.message}
              </p>
            )}
          </div>

          {/* Bloque */}
          <div className="space-y-2">
            <Label htmlFor="bloque">
              Bloque <span className="text-red-500">*</span>
            </Label>
            <Select id="bloque" {...register("bloque")}>
              {Object.entries(BloqueLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            {errors.bloque && (
              <p className="text-sm text-destructive">{errors.bloque.message}</p>
            )}
          </div>

          {/* Piso */}
          <div className="space-y-2">
            <Label htmlFor="piso">
              Piso <span className="text-red-500">*</span>
            </Label>
            <Select id="piso" {...register("piso")}>
              {Object.entries(PisoLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            {errors.piso && (
              <p className="text-sm text-destructive">{errors.piso.message}</p>
            )}
          </div>

          {/* Tipo de Unidad */}
          <div className="space-y-2">
            <Label htmlFor="tipoUnidad">
              Tipo de Unidad <span className="text-red-500">*</span>
            </Label>
            <Select id="tipoUnidad" {...register("tipoUnidad")}>
              {Object.entries(TipoUnidadLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            {errors.tipoUnidad && (
              <p className="text-sm text-destructive">
                {errors.tipoUnidad.message}
              </p>
            )}
          </div>

          {/* Superficie */}
          <div className="space-y-2">
            <Label htmlFor="superficie">
              Superficie (m²) <span className="text-red-500">*</span>
            </Label>
            <Input
              id="superficie"
              type="number"
              step="0.01"
              {...register("superficie")}
              aria-invalid={!!errors.superficie}
            />
            {errors.superficie && (
              <p className="text-sm text-destructive">
                {errors.superficie.message}
              </p>
            )}
          </div>

          {/* Dormitorios */}
          <div className="space-y-2">
            <Label htmlFor="dormitorios">
              Dormitorios <span className="text-red-500">*</span>
            </Label>
            <Input
              id="dormitorios"
              type="number"
              {...register("dormitorios")}
              aria-invalid={!!errors.dormitorios}
            />
            {errors.dormitorios && (
              <p className="text-sm text-destructive">
                {errors.dormitorios.message}
              </p>
            )}
          </div>

          {/* Baños */}
          <div className="space-y-2">
            <Label htmlFor="banos">
              Baños <span className="text-red-500">*</span>
            </Label>
            <Input
              id="banos"
              type="number"
              {...register("banos")}
              aria-invalid={!!errors.banos}
            />
            {errors.banos && (
              <p className="text-sm text-destructive">{errors.banos.message}</p>
            )}
          </div>

          {/* Estado */}
          <div className="space-y-2">
            <Label htmlFor="estado">
              Estado <span className="text-red-500">*</span>
            </Label>
            <Select id="estado" {...register("estado")}>
              {Object.entries(EstadoUnidadLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            {errors.estado && (
              <p className="text-sm text-destructive">{errors.estado.message}</p>
            )}
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4">Características</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Tiene Balcón */}
          <div className="flex items-center space-x-2">
            <Checkbox id="tieneBalcon" {...register("tieneBalcon")} />
            <Label htmlFor="tieneBalcon" className="cursor-pointer">
              Tiene Balcón
            </Label>
          </div>

          {/* Tiene Terraza */}
          <div className="flex items-center space-x-2">
            <Checkbox id="tieneTerraza" {...register("tieneTerraza")} />
            <Label htmlFor="tieneTerraza" className="cursor-pointer">
              Tiene Terraza
            </Label>
          </div>

          {/* Tiene Parqueo */}
          <div className="flex items-center space-x-2">
            <Checkbox id="tieneParqueo" {...register("tieneParqueo")} />
            <Label htmlFor="tieneParqueo" className="cursor-pointer">
              Tiene Parqueo
            </Label>
          </div>

          {/* Gas Domiciliario */}
          <div className="flex items-center space-x-2">
            <Checkbox id="gasDomiciliario" {...register("gasDomiciliario")} />
            <Label htmlFor="gasDomiciliario" className="cursor-pointer">
              Gas Domiciliario
            </Label>
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4">Parqueo y Baulera</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Número de Parqueo */}
          <div className="space-y-2">
            <Label htmlFor="numeroParqueo">Número de Parqueo</Label>
            <Input
              id="numeroParqueo"
              {...register("numeroParqueo")}
              disabled={!tieneParqueo}
              placeholder={tieneParqueo ? "Ingrese número" : "No tiene parqueo"}
            />
          </div>

          {/* Tiene Baulera */}
          <div className="flex items-center space-x-2">
            <Checkbox id="tieneBaulera" {...register("tieneBaulera")} />
            <Label htmlFor="tieneBaulera" className="cursor-pointer">
              Tiene Baulera
            </Label>
          </div>

          {/* Número de Baulera */}
          <div className="space-y-2">
            <Label htmlFor="numeroBaulera">Número de Baulera</Label>
            <Input
              id="numeroBaulera"
              {...register("numeroBaulera")}
              disabled={!tieneBaulera}
              placeholder={tieneBaulera ? "Ingrese número" : "No tiene baulera"}
            />
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4">Servicios</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Medidor de Agua */}
          <div className="space-y-2">
            <Label htmlFor="medidorAgua">Medidor de Agua</Label>
            <Input
              id="medidorAgua"
              {...register("medidorAgua")}
              placeholder="Número del medidor"
            />
          </div>

          {/* Medidor de Luz */}
          <div className="space-y-2">
            <Label htmlFor="medidorLuz">Medidor de Luz</Label>
            <Input
              id="medidorLuz"
              {...register("medidorLuz")}
              placeholder="Número del medidor"
            />
          </div>
        </div>
      </Card>

      {/* Botones de Acción */}
      <div className="flex justify-end gap-4">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancelar
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Guardando..." : unidad ? "Actualizar" : "Crear"}
        </Button>
      </div>
    </form>
  )
}

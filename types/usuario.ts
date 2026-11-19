import { z } from "zod"

export const PasswordSchema = z.string().min(8, "Usa al menos 8 caracteres").max(72, "Usa como máximo 72 caracteres")
  .refine(value => new TextEncoder().encode(value).length <= 72, "La contraseña supera el límite de 72 bytes; reduce su longitud")
export const UsuarioSchema = z.object({
  nombres: z.string().trim().min(1).max(150),
  apellidos: z.string().trim().min(1).max(150),
  email: z.string().trim().email(),
  password: PasswordSchema,
  rolId: z.string().min(1),
  propietarioId: z.string().min(1).nullable().optional(),
  inquilinoId: z.string().min(1).nullable().optional(),
  activo: z.boolean().default(true),
})
export const UsuarioUpdateSchema = UsuarioSchema.partial().extend({ activo: z.boolean().optional() })

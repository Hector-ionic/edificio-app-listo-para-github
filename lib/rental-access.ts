import type { Prisma } from "@prisma/client"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { ApiError } from "@/lib/api"
import { normalizeRole } from "@/lib/roles"

export type RentalReader = {
  id: string
  role: "Admin" | "Propietario" | "Inquilino"
  propietarioId: string | null
  inquilinoId: string | null
}

/** El historial propio sigue disponible tras una salida; no amplía el acceso a otras APIs. */
export async function requireRentalReader(): Promise<RentalReader> {
  const session = await auth()
  if (!session?.user?.id) throw new ApiError(401, "Inicia sesión para continuar")
  const account = await prisma.usuario.findUnique({ where: { id: session.user.id },
    select: { id: true, activo: true, propietarioId: true, inquilinoId: true, rol: { select: { nombre: true } } } })
  if (!account?.activo) throw new ApiError(401, "La cuenta no está activa")
  const role = normalizeRole(account.rol.nombre)
  if (role !== "Admin" && role !== "Propietario" && role !== "Inquilino") throw new ApiError(403, "No tienes permisos para consultar alquileres")
  if (role === "Propietario" && !account.propietarioId || role === "Inquilino" && !account.inquilinoId) throw new ApiError(403, "Esta cuenta no tiene un residente vinculado")
  return { id: account.id, role, propietarioId: account.propietarioId, inquilinoId: account.inquilinoId }
}

export function rentalScope(user: RentalReader): Prisma.AlquilerWhereInput {
  if (user.role === "Admin") return {}
  if (user.role === "Inquilino") return { inquilinoId: user.inquilinoId! }
  return { unidad: { propietarios: { some: { propietarioId: user.propietarioId!, vigente: true } } } }
}

export async function assertRentalOwnership(db: Prisma.TransactionClient, propietarioId: string | null, unidadId: string) {
  if (!propietarioId || !await db.propietarioUnidad.findUnique({
    where: { propietarioId_unidadId: { propietarioId, unidadId }, vigente: true }, select: { id: true },
  })) throw new ApiError(403, "Sólo puedes registrar o modificar alquileres de tus departamentos")
}

/** Las escrituras desde el portal requieren una petición JSON del mismo origen. */
export function assertRentalWriteOrigin(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin ||
      request.headers.get("sec-fetch-site") === "cross-site") throw new ApiError(403, "La solicitud debe realizarse desde este portal")
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") throw new ApiError(415, "Envía los datos como JSON")
}

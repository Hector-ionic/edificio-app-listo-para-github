import { NextResponse } from "next/server"
import { ZodError } from "zod"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { normalizeRole, type AppRole } from "@/lib/roles"
import { currentRentalWhere } from "@/lib/rental-period"

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export async function requireRoles(...allowed: AppRole[]) {
  const session = await auth()
  if (!session?.user?.id) {
    return { response: NextResponse.json({ error: "Inicia sesión para continuar" }, { status: 401 }) }
  }
  // Consultar la cuenta actual también revoca permisos de sesiones antiguas.
  const account = await prisma.usuario.findUnique({
    where: { id: session.user.id },
    select: { id: true, activo: true, propietarioId: true, inquilinoId: true, rol: { select: { nombre: true } } },
  })
  if (!account?.activo) {
    return { response: NextResponse.json({ error: "La cuenta no está activa" }, { status: 401 }) }
  }
  const role = normalizeRole(account.rol.nombre)
  if (!role || (allowed.length > 0 && !allowed.includes(role))) {
    return { response: NextResponse.json({ error: "No tienes permisos para esta operación" }, { status: 403 }) }
  }
  if (role === "Inquilino") {
    const rental = account.inquilinoId && await prisma.alquiler.findFirst({
      where: { inquilinoId: account.inquilinoId, inquilino: { activo: true }, ...currentRentalWhere() }, select: { id: true },
    })
    if (!rental) return { response: NextResponse.json({ error: "No tienes un alquiler vigente. Contacta con administración." }, { status: 403 }) }
  }
  return { user: { id: account.id, propietarioId: account.propietarioId, inquilinoId: account.inquilinoId, role } }
}

export function apiError(error: unknown) {
  if (error instanceof ApiError) return NextResponse.json({ error: error.message }, { status: error.status })
  if (error instanceof ZodError) return NextResponse.json({ error: "Datos inválidos", details: error.issues }, { status: 400 })
  if (error instanceof SyntaxError) return NextResponse.json({ error: "El cuerpo debe ser JSON válido" }, { status: 400 })
  const code = error && typeof error === "object" && "code" in error ? error.code : null
  if (code === "P2002") return NextResponse.json({ error: "Ya existe un registro con esos datos" }, { status: 409 })
  if (code === "P2025") return NextResponse.json({ error: "Registro no encontrado" }, { status: 404 })
  if (code === "P2003") return NextResponse.json({ error: "El registro tiene relaciones pendientes o una referencia inválida" }, { status: 409 })
  if (code === "P2034") return NextResponse.json({ error: "Los datos cambiaron. Vuelve a intentar la operación" }, { status: 409 })
  console.error("Error de API:", error)
  return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 })
}

import { NextResponse } from "next/server"
import { createHash } from "node:crypto"
import { z } from "zod"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { ApiError, apiError } from "@/lib/api"
import { serializable } from "@/lib/transaction"
import { PasswordSchema } from "@/types/usuario"

const Schema = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/), password: PasswordSchema })
const invalidLink = () => new ApiError(400, "Enlace inválido o expirado. Solicita uno nuevo.")

export async function POST(request: Request) {
  try {
    const { token, password } = Schema.parse(await request.json())
    const digest = createHash("sha256").update(token).digest("hex")
    const candidate = await prisma.passwordResetToken.findUnique({ where: { token: digest } })
    if (!candidate || candidate.expiresAt <= new Date()) throw invalidLink()
    const hashedPassword = await bcrypt.hash(password, 10)
    await serializable(async tx => {
      // Volver a validar dentro de la transacción evita reutilizar el enlace en paralelo.
      const current = await tx.passwordResetToken.findUnique({ where: { token: digest } })
      if (!current || current.expiresAt <= new Date()) throw invalidLink()
      const user = await tx.usuario.findUnique({ where: { email: current.email } })
      if (!user?.activo) throw invalidLink()
      await tx.usuario.update({ where: { id: user.id }, data: { password: hashedPassword } })
      await tx.passwordResetToken.deleteMany({ where: { email: current.email } })
    })
    return NextResponse.json({ success: true })
  } catch (error) { return apiError(error) }
}

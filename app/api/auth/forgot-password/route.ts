import { NextResponse } from "next/server"
import { createHash, randomBytes } from "node:crypto"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { apiError } from "@/lib/api"
import { sendPasswordResetEmail } from "@/lib/mail"

const Schema = z.object({ email: z.string().trim().email().max(254) })

export async function POST(request: Request) {
  try {
    const { email } = Schema.parse(await request.json())
    const user = await prisma.usuario.findFirst({
      where: { email: { equals: email, mode: "insensitive" }, activo: true },
    })
    if (user) {
      const token = randomBytes(32).toString("hex")
      // La base solo conserva el resumen: leerla no permite usar el enlace.
      const record = await prisma.passwordResetToken.create({ data: {
        email: user.email,
        token: createHash("sha256").update(token).digest("hex"),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      } })
      const result = await sendPasswordResetEmail(user.email, token)
      if (!result.success) {
        await prisma.passwordResetToken.deleteMany({ where: { id: record.id } })
      }
    }
    // La respuesta no revela si hay una cuenta activa con ese correo.
    return NextResponse.json({ success: true })
  } catch (error) { return apiError(error) }
}

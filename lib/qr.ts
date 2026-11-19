import { createHmac, timingSafeEqual } from "node:crypto"
import { dateKey, isCalendarDate } from "@/lib/dates"

function signature(id: string, day: string) {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error("Falta configurar AUTH_SECRET")
  return createHmac("sha256", secret).update(`visita:${id}:${day}`).digest("base64url")
}

export function visitToken(visit: { id: string; fechaVisita: string | Date }) {
  const day = dateKey(visit.fechaVisita)
  return `${day}.${signature(visit.id, day)}`
}

export function verifyVisitToken(id: string, token: string) {
  const [day, signed, extra] = token.split(".")
  if (!id || !day || !isCalendarDate(day) || !signed || extra !== undefined) return false
  const expected = Buffer.from(signature(id, day))
  const actual = Buffer.from(signed)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

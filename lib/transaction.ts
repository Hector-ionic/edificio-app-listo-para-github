import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"

/** Reintentar una transacción completa evita escrituras parciales y conflictos concurrentes. */
export async function serializable<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(operation, { isolationLevel: "Serializable", timeout: 15000 })
    } catch (error) {
      if (attempt >= 2 || !error || typeof error !== "object" || !("code" in error) || error.code !== "P2034") throw error
    }
  }
}

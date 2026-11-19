export const ROLES = ["Admin", "Propietario", "Inquilino", "Guardia"] as const
export type AppRole = (typeof ROLES)[number]

export function normalizeRole(value: string | null | undefined): AppRole | null {
  switch (value?.trim().toLowerCase()) {
    case "admin":
    case "administrador": return "Admin"
    case "propietario": return "Propietario"
    case "inquilino": return "Inquilino"
    case "guardia": return "Guardia"
    default: return null
  }
}

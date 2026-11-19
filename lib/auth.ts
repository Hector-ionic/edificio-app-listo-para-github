import NextAuth, { NextAuthConfig } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import { prisma } from "@/lib/prisma"
import bcrypt from "bcryptjs"
import { normalizeRole } from "@/lib/roles"

export const authOptions: NextAuthConfig = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        identificador: { label: "Email o CI", type: "text" },
        password: { label: "Contraseña", type: "password" }
      },
      async authorize(credentials) {
        try {
          
          if (typeof credentials?.identificador !== "string" || typeof credentials?.password !== "string" || !credentials.identificador.trim() || !credentials.password || credentials.password.length > 72) {
            return null
          }

          const identificador = credentials.identificador.trim();
          
          // 1. Buscar usuario por email o por CI del propietario vinculado
          const user = await prisma.usuario.findFirst({
            where: {
              OR: [
                { email: { equals: identificador, mode: "insensitive" } },
                {
                  propietario: {
                    documentoIdentidad: identificador
                  }
                },
                {
                  inquilino: { documentoIdentidad: identificador }
                }
              ]
            },
            include: { 
              rol: true,
              propietario: true,
              inquilino: true
            }
          })


          if (!user?.activo) {
            return null
          }

          const isPasswordValid = await bcrypt.compare(credentials.password as string, user.password)
          
          if (!isPasswordValid) {
            return null
          }

          const mappedRole = normalizeRole(user.rol.nombre)
          if (!mappedRole) return null

          return {
            id: user.id,
            email: user.email,
            name: `${user.nombres} ${user.apellidos}`,
            role: mappedRole,
            sessionVersion: user.updatedAt.toISOString()
          }
        } catch (error) {
          console.error("[AUTH] ERROR in authorize:", error)
          return null
        }
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role
        token.id = user.id
        token.sessionVersion = user.sessionVersion
      }
      if (typeof token.id !== "string") return null
      const current = await prisma.usuario.findUnique({ where: { id: token.id }, include: { rol: true } })
      if (!current?.activo || token.sessionVersion !== current.updatedAt.toISOString()) return null
      const role = normalizeRole(current.rol.nombre)
      if (!role) return null
      token.role = role
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.role = token.role as string
        session.user.id = token.id as string
      }
      return session
    }
  },
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt"
  },
}

export const { handlers, auth, signIn, signOut } = NextAuth(authOptions)

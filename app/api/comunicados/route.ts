import { requireRoles, apiError } from "@/lib/api"
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { z } from "zod"
import { DateSchema } from "@/types/automatizacion"
import { notifyUsers, audit } from "@/lib/notifications"
import { serializable } from "@/lib/transaction"
import { storedDate, todayInBolivia } from "@/lib/dates"

export async function GET() {
  try {
    const access = await requireRoles("Admin", "Propietario", "Inquilino", "Guardia")
    if (access.response) return access.response

    const comunicados = await prisma.comunicado.findMany({
      where: access.user.role === "Admin" ? {} : { activo: true, OR: [{ fechaExpiracion: null }, { fechaExpiracion: { gte: storedDate(todayInBolivia()) } }] },
      orderBy: { createdAt: 'desc' }
    })
    return NextResponse.json(comunicados)
  } catch (error) {
    console.error("Error GET comunicados:", error)
    return NextResponse.json({ error: "Error al obtener comunicados" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireRoles("Admin")
    if (access.response) return access.response
    const data = z.object({
      titulo:z.string().trim().min(1).max(200),contenido:z.string().trim().min(1).max(20000),
      prioridad:z.enum(["BAJA","MEDIA","ALTA"]).default("MEDIA"),
      fechaExpiracion:DateSchema.nullish(),
    }).parse(await request.json())
    const comunicado=await serializable(async tx=>{
      const created=await tx.comunicado.create({data:{...data,fechaExpiracion:data.fechaExpiracion?storedDate(data.fechaExpiracion):null}})
      const users=await tx.usuario.findMany({where:{activo:true},select:{id:true}})
      await notifyUsers(tx,users.map(u=>u.id),"comunicado:"+created.id,data.titulo,data.contenido,"/dashboard/propietario/comunicados","COMUNICADO")
      await audit(tx,access.user.id,"COMUNICADO_PUBLICADO",created.id,{prioridad:data.prioridad})
      return created
    })
    return NextResponse.json(comunicado)
  } catch(error){return apiError(error)}
}

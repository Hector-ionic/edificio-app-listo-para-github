import { NextResponse } from "next/server";
import { requireRoles, apiError, ApiError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { PlanSchema } from "@/types/automatizacion";
import { storedDate } from "@/lib/dates";
import { audit } from "@/lib/notifications";
export async function GET() {
  try {
    const access = await requireRoles("Admin", "Guardia");
    if (access.response) return access.response;
    const scope =
      access.user.role === "Admin" ? {} : { responsableId: access.user.id };
    const [planes, tareas] = await Promise.all([
      prisma.planMantenimiento.findMany({
        where: scope,
        orderBy: { proximaFecha: "asc" },
      }),
      prisma.tareaMantenimiento.findMany({
        where: { plan: scope },
        include: { plan: true },
        orderBy: { fechaProgramada: "desc" },
        take: 100,
      }),
    ]);
    return NextResponse.json({ planes, tareas });
  } catch (error) {
    return apiError(error);
  }
}
export async function POST(req: Request) {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    const data = PlanSchema.parse(await req.json());
    if (
      data.responsableId &&
      !(await prisma.usuario.findFirst({
        where: {
          id: data.responsableId,
          activo: true,
          rol: {
            nombre: {
              in: [
                "Admin",
                "ADMIN",
                "Administrador",
                "administrador",
                "Guardia",
                "GUARDIA",
                "guardia",
              ],
            },
          },
        },
      }))
    )
      throw new ApiError(400, "Responsable inválido");
    const plan = await prisma.planMantenimiento.create({
      data: { ...data, proximaFecha: storedDate(data.proximaFecha) },
    });
    await audit(prisma, access.user.id, "PLAN_CREADO", plan.id, {
      equipo: plan.equipo,
    });
    return NextResponse.json(plan, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}

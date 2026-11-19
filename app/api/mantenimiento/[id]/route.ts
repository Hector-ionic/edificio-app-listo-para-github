import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRoles, apiError, ApiError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { PlanSchema } from "@/types/automatizacion";
import { storedDate } from "@/lib/dates";
import { audit, notifyUsers, adminIds } from "@/lib/notifications";
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    const { id } = await params,
      data = PlanSchema.parse(await req.json());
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
    const plan = await prisma.planMantenimiento.update({
      where: { id },
      data: { ...data, proximaFecha: storedDate(data.proximaFecha) },
    });
    await audit(prisma, access.user.id, "PLAN_ACTUALIZADO", id, {
      activo: plan.activo,
    });
    return NextResponse.json(plan);
  } catch (error) {
    return apiError(error);
  }
}
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const access = await requireRoles("Admin", "Guardia");
    if (access.response) return access.response;
    const { id } = await params,
      { notas } = z
        .object({ notas: z.string().trim().min(3).max(2000) })
        .strict()
        .parse(await req.json());
    const result = await prisma.$transaction(async (tx) => {
      const task = await tx.tareaMantenimiento.findUnique({
        where: { id },
        include: { plan: true },
      });
      if (!task) throw new ApiError(404, "Tarea no encontrada");
      if (
        access.user.role !== "Admin" &&
        task.plan.responsableId !== access.user.id
      )
        throw new ApiError(403, "Esta tarea no te está asignada");
      if (task.estado === "COMPLETADA") return task;
      const updated = await tx.tareaMantenimiento.update({
        where: { id },
        data: {
          estado: "COMPLETADA",
          notas,
          completadaEn: new Date(),
          completadaPor: access.user.id,
        },
      });
      await audit(tx, access.user.id, "MANTENIMIENTO_COMPLETADO", id, {
        notas,
      });
      await notifyUsers(
        tx,
        await adminIds(tx),
        "mantenimiento-completo:" + id,
        "Mantenimiento completado",
        task.plan.equipo,
        "/dashboard/admin/operaciones",
        "MANTENIMIENTO",
      );
      return updated;
    });
    return NextResponse.json(result);
  } catch (error) {
    return apiError(error);
  }
}

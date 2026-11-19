import { NextResponse } from "next/server";
import { requireRoles, apiError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { IncidentSchema } from "@/types/automatizacion";
import { notifyUsers, adminIds } from "@/lib/notifications";
export async function GET() {
  try {
    const access = await requireRoles();
    if (access.response) return access.response;
    const where =
      access.user.role === "Admin"
        ? {}
        : access.user.role === "Guardia"
          ? {
              OR: [
                { usuarioId: access.user.id },
                { responsableId: access.user.id },
              ],
            }
          : { usuarioId: access.user.id };
    return NextResponse.json(
      await prisma.incidencia.findMany({
        where,
        select: {
          id: true,
          titulo: true,
          descripcion: true,
          categoria: true,
          estado: true,
          prioridad: true,
          usuarioId: true,
          responsableId: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    );
  } catch (error) {
    return apiError(error);
  }
}
export async function POST(req: Request) {
  try {
    const access = await requireRoles();
    if (access.response) return access.response;
    const data = IncidentSchema.parse(await req.json());
    const result = await prisma.$transaction(async (tx) => {
      const admins = await adminIds(tx);
      const guard =
        data.categoria === "SEGURIDAD"
          ? await tx.usuario.findFirst({
              where: {
                activo: true,
                rol: { nombre: { in: ["GUARDIA", "Guardia"] } },
              },
              orderBy: { id: "asc" },
              select: { id: true },
            })
          : null;
      const responsableId = guard?.id ?? admins[0] ?? null;
      const incident = await tx.incidencia.create({
        data: {
          ...data,
          usuarioId: access.user.id,
          responsableId,
          historial: {
            create: {
              usuarioId: access.user.id,
              estado: "ABIERTA",
              comentario: "Incidencia registrada y asignada",
            },
          },
        },
      });
      await notifyUsers(
        tx,
        [...admins, ...(responsableId ? [responsableId] : [])],
        "incidencia:" + incident.id,
        "Nueva incidencia",
        incident.titulo,
        "/dashboard/admin/operaciones",
        "INCIDENCIA",
      );
      return { id: incident.id };
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}

import { NextResponse } from "next/server";
import { requireRoles, apiError, ApiError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { IncidentUpdateSchema } from "@/types/automatizacion";
import { notifyUsers } from "@/lib/notifications";
import { serializable } from "@/lib/transaction";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const access = await requireRoles();
    if (access.response) return access.response;
    const incident = await prisma.incidencia.findUnique({
      where: { id: (await params).id },
      include: { historial: { orderBy: { createdAt: "asc" } } },
    });
    if (!incident) throw new ApiError(404, "Incidencia no encontrada");
    if (
      access.user.role !== "Admin" &&
      incident.usuarioId !== access.user.id &&
      incident.responsableId !== access.user.id
    )
      throw new ApiError(403, "No tienes acceso a esta incidencia");
    return NextResponse.json(incident);
  } catch (error) {
    return apiError(error);
  }
}
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const access = await requireRoles();
    if (access.response) return access.response;
    const { id } = await params,
      data = IncidentUpdateSchema.parse(await req.json());
    const result = await serializable(async (tx) => {
      const current = await tx.incidencia.findUnique({ where: { id } });
      if (!current) throw new ApiError(404, "Incidencia no encontrada");
      const manager =
        access.user.role === "Admin" ||
        (access.user.role === "Guardia" &&
          current.responsableId === access.user.id);
      if (!manager && current.usuarioId !== access.user.id)
        throw new ApiError(403, "No tienes acceso");
      if (data.responsableId !== undefined && access.user.role !== "Admin")
        throw new ApiError(403, "Solo administración puede reasignar");
      if (
        data.estado &&
        !manager &&
        !(data.estado === "CERRADA" && current.estado === "RESUELTA")
      )
        throw new ApiError(
          403,
          "Solo puedes cerrar una incidencia ya resuelta",
        );
      if (
        data.responsableId &&
        !(await tx.usuario.findFirst({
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
      const updated = await tx.incidencia.update({
        where: { id },
        data: { estado: data.estado, responsableId: data.responsableId },
      });
      const event = await tx.historialIncidencia.create({
        data: {
          incidenciaId: id,
          usuarioId: access.user.id,
          estado: updated.estado,
          comentario: data.comentario,
        },
      });
      await notifyUsers(
        tx,
        [
          current.usuarioId,
          ...(updated.responsableId ? [updated.responsableId] : []),
        ],
        "incidencia-evento:" + event.id,
        "Actualización de incidencia",
        current.titulo + ": " + updated.estado,
        "/dashboard/admin/operaciones",
        "INCIDENCIA",
      );
      return { id, estado: updated.estado };
    });
    return NextResponse.json(result);
  } catch (error) {
    return apiError(error);
  }
}

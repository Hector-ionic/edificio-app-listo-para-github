import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { currentRentalWhere } from "@/lib/rental-period";
import { residentUserIds } from "@/lib/resident-access";
type Database = Prisma.TransactionClient;
export async function notifyUsers(
  db: Database,
  ids: string[],
  key: string,
  title: string,
  content: string,
  link: string,
  type = "SISTEMA",
) {
  if (!ids.length) return;
  const recipients = await db.usuario.findMany({
    where: { id: { in: [...new Set(ids)] }, activo: true, OR: [
      { inquilinoId: null }, { inquilino: { activo: true, alquileres: { some: currentRentalWhere() } } },
    ] },
    select: { id: true, rol: { select: { nombre: true } } },
  });
  for (const user of recipients) {
    const usuarioId = user.id,
      role = user.rol.nombre.toLowerCase();
    const isResident = role === "propietario" || role === "inquilino";
    const destination =
      link.endsWith("/operaciones") || link.endsWith("/incidencias")
        ? role === "guardia"
          ? "/dashboard/guardia/operaciones"
          : isResident
            ? "/dashboard/propietario/incidencias"
            : "/dashboard/admin/operaciones"
        : type === "COMUNICADO"
          ? role === "guardia"
            ? "/dashboard/guardia"
            : isResident
              ? "/dashboard/propietario/comunicados"
              : "/dashboard/admin/comunicados"
          : link;
    await db.notificacion.upsert({
      where: { clave: key + ":" + usuarioId },
      update: {},
      create: {
        clave: key + ":" + usuarioId,
        usuarioId,
        tipo: type,
        titulo: title,
        contenido: content,
        enlace: role === "inquilino" ? destination.replace("/dashboard/propietario", "/dashboard/inquilino") : destination,
      },
    });
  }
}
export async function adminIds(db: Database = prisma) {
  const users = await db.usuario.findMany({
    where: {
      activo: true,
      rol: {
        nombre: { in: ["Admin", "ADMIN", "administrador", "Administrador"] },
      },
    },
    select: { id: true },
  });
  return users.map((u) => u.id);
}
export async function ownerIds(db: Database, unidadId: string) {
  return residentUserIds(db, unidadId);
}
export async function audit(
  db: Database,
  actorId: string | null,
  accion: string,
  entidadId: string | null,
  detalle: Prisma.InputJsonValue,
) {
  return db.eventoAuditoria.create({
    data: { actorId, accion, entidadId, detalle },
  });
}

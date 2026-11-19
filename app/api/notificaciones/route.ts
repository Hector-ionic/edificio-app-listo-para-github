import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRoles, apiError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
export async function GET() {
  try {
    const access = await requireRoles();
    if (access.response) return access.response;
    const [items, noLeidas] = await Promise.all([
      prisma.notificacion.findMany({
        where: { usuarioId: access.user.id },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.notificacion.count({
        where: { usuarioId: access.user.id, leidaEn: null },
      }),
    ]);
    return NextResponse.json({ items, noLeidas });
  } catch (error) {
    return apiError(error);
  }
}
export async function PATCH(req: Request) {
  try {
    const access = await requireRoles();
    if (access.response) return access.response;
    const { id } = z
      .object({ id: z.string().optional() })
      .strict()
      .parse(await req.json());
    await prisma.notificacion.updateMany({
      where: {
        usuarioId: access.user.id,
        leidaEn: null,
        ...(id ? { id } : {}),
      },
      data: { leidaEn: new Date() },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return apiError(error);
  }
}

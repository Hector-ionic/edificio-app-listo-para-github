import { NextResponse } from "next/server";
import { requireRoles, apiError, ApiError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/notifications";
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    const { id } = await params;
    const result = await prisma.tareaAutomatica.updateMany({
      where: { id, estado: { in: ["ERROR", "PENDIENTE"] } },
      data: {
        estado: "PENDIENTE",
        intentos: 0,
        ejecutarEn: new Date(),
        ultimoError: null,
      },
    });
    if (!result.count)
      throw new ApiError(409, "La tarea está ejecutándose o ya terminó");
    await audit(prisma, access.user.id, "TAREA_REINTENTADA", id, {});
    return NextResponse.json({ success: true });
  } catch (error) {
    return apiError(error);
  }
}

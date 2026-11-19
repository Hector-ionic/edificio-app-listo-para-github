import { prisma } from "@/lib/prisma";
import { apiError, ApiError, requireRoles } from "@/lib/api";
import {
  getResidentContext,
  residentExpenseWhere,
} from "@/lib/resident-access";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const access = await requireRoles("Admin", "Propietario", "Inquilino");
    if (access.response) return access.response;
    const context =
      access.user.role === "Admin"
        ? null
        : await getResidentContext(prisma, access.user.id);
    const receipt = await prisma.comprobanteExpensa.findFirst({
      where: {
        id: (await params).id,
        ...(context ? { expensa: residentExpenseWhere(context) } : {}),
        ...(access.user.role === "Inquilino"
          ? { usuarioId: access.user.id }
          : {}),
      },
      select: { archivoDatos: true, archivoNombre: true, archivoTipo: true },
    });
    if (!receipt)
      throw new ApiError(404, "Documento no encontrado o sin acceso");
    return new Response(Buffer.from(receipt.archivoDatos, "base64"), {
      headers: {
        "Content-Type": receipt.archivoTipo,
        "Content-Disposition":
          "attachment; filename*=UTF-8''" +
          encodeURIComponent(receipt.archivoNombre),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return apiError(error);
  }
}

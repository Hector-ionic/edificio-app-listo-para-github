import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, apiError, requireRoles } from "@/lib/api";
import { serializable } from "@/lib/transaction";
import {
  getResidentContext,
  residentExpenseWhere,
} from "@/lib/resident-access";
import {
  MAX_RECEIPT_BYTES,
  receiptFile,
  receiptMetadata,
} from "@/lib/expense-receipts";
import { ComprobanteSchema, RevisionComprobanteSchema } from "@/types/finanzas";
import { adminIds, audit, notifyUsers } from "@/lib/notifications";

export async function GET(req: Request) {
  try {
    const access = await requireRoles("Admin", "Propietario", "Inquilino");
    if (access.response) return access.response;
    const expensaId = new URL(req.url).searchParams.get("expensaId");
    const context =
      access.user.role === "Admin"
        ? null
        : await getResidentContext(prisma, access.user.id);
    const comprobantes = await prisma.comprobanteExpensa.findMany({
      where: {
        ...(expensaId ? { expensaId } : {}),
        ...(context ? { expensa: residentExpenseWhere(context) } : {}),
        ...(access.user.role === "Inquilino"
          ? { usuarioId: access.user.id }
          : {}),
      },
      select: {
        ...receiptMetadata,
        usuario: { select: { nombres: true, apellidos: true } },
        expensa: {
          select: {
            mes: true,
            anio: true,
            unidad: { select: { numeroNombre: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 500,
    });
    return NextResponse.json(comprobantes);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const access = await requireRoles("Admin", "Propietario", "Inquilino");
    if (access.response) return access.response;
    if (
      Number(req.headers.get("content-length") ?? 0) >
      MAX_RECEIPT_BYTES + 65536
    )
      throw new ApiError(413, "El documento supera el tamaño permitido");
    if (!req.headers.get("content-type")?.startsWith("multipart/form-data"))
      throw new ApiError(
        400,
        "Adjunta el archivo del comprobante junto con el cálculo mensual",
      );
    const form = await req.formData();
    // Rechaza campos de cobro, importe o método: este recurso solo archiva documentos.
    const fields = Object.fromEntries(
      [...form.entries()].filter(([key]) => key !== "archivo"),
    );
    const data = ComprobanteSchema.parse(fields);
    const uploaded = form.get("archivo");
    if (!uploaded || typeof uploaded === "string" || !uploaded.size)
      throw new ApiError(
        400,
        "Selecciona el comprobante entregado por administración",
      );
    if (uploaded.size > MAX_RECEIPT_BYTES)
      throw new ApiError(400, "Adjunta un documento de hasta 4 MB");
    const file = receiptFile(
      new Uint8Array(await uploaded.arrayBuffer()),
      uploaded.type,
      uploaded.name,
    );
    const result = await serializable(async (tx) => {
      const context =
        access.user.role === "Admin"
          ? null
          : await getResidentContext(tx, access.user.id);
      const expense = await tx.expensa.findFirst({
        where: {
          id: data.expensaId,
          ...(context ? residentExpenseWhere(context) : {}),
        },
      });
      if (!expense)
        throw new ApiError(403, "No tienes acceso al cálculo mensual indicado");
      const duplicate = await tx.comprobanteExpensa.findFirst({
        where: { expensaId: data.expensaId, archivoSha256: file.archivoSha256 },
      });
      if (duplicate)
        throw new ApiError(409, "Este archivo ya está en el historial del mes");
      const receipt = await tx.comprobanteExpensa.create({
        data: { ...data, ...file, usuarioId: access.user.id },
        select: receiptMetadata,
      });
      await audit(tx, access.user.id, "COMPROBANTE_ADJUNTADO", receipt.id, {
        expensaId: expense.id,
        archivoSha256: file.archivoSha256,
      });
      await notifyUsers(
        tx,
        await adminIds(tx),
        "comprobante:" + receipt.id,
        "Comprobante recibido para archivo",
        "Revisa el documento adjunto al cálculo " +
          expense.mes +
          "/" +
          expense.anio +
          ".",
        "/dashboard/admin/finanzas?tab=comprobantes",
        "COMPROBANTE",
      );
      return receipt;
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(req: Request) {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    const { id, ...review } = RevisionComprobanteSchema.parse(await req.json());
    const result = await serializable(async (tx) => {
      const current = await tx.comprobanteExpensa.findUnique({ where: { id } });
      if (!current) throw new ApiError(404, "Documento no encontrado");
      const receipt = await tx.comprobanteExpensa.update({
        where: { id },
        data: {
          ...review,
          revisadoPor: access.user.id,
          revisadoEn: new Date(),
        },
        select: receiptMetadata,
      });
      await audit(tx, access.user.id, "COMPROBANTE_REVISADO", id, {
        estado: review.estado,
        notaRevision: review.notaRevision,
      });
      await notifyUsers(
        tx,
        [current.usuarioId],
        "revision-comprobante:" + id + ":" + receipt.revisadoEn?.toISOString(),
        "Revisión de tu comprobante",
        review.estado === "ARCHIVADO"
          ? "Tu documento quedó archivado en el historial."
          : "El documento requiere corrección: " + review.notaRevision,
        "/dashboard/propietario/finanzas#comprobantes",
        "COMPROBANTE",
      );
      return receipt;
    });
    // No crea pagos ni modifica importes o estados financieros.
    return NextResponse.json(result);
  } catch (error) {
    return apiError(error);
  }
}

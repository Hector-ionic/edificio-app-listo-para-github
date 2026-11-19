import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRoles, apiError, ApiError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { serializable } from "@/lib/transaction";
import { previousPeriod } from "@/lib/automation-policy";
import { audit } from "@/lib/notifications";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    const proposal = await prisma.lecturaPropuesta.findUnique({
      where: { id: (await params).id },
    });
    if (!proposal) throw new ApiError(404, "Propuesta no encontrada");
    return NextResponse.json(proposal);
  } catch (error) {
    return apiError(error);
  }
}
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    const { id } = await params,
      data = z
        .object({
          aprobar: z.boolean(),
          lectura: z.number().min(0).max(100000000).optional(),
          lecturaAnterior: z.number().min(0).max(100000000).optional(),
        })
        .strict()
        .parse(await req.json());
    const result = await serializable(async (tx) => {
      const current = await tx.lecturaPropuesta.findUnique({ where: { id } });
      if (!current) throw new ApiError(404, "Propuesta no encontrada");
      if (current.estado !== "PENDIENTE")
        throw new ApiError(409, "Esta propuesta ya fue revisada");
      if (data.aprobar) {
        const { unidadId, mes, anio } = current,
          key = { unidadId_mes_anio: { unidadId, mes, anio } };
        if (await tx.expensa.findUnique({ where: key }))
          throw new ApiError(409, "La expensa ya fue emitida");
        if (
          await tx.lecturaAgua.findFirst({
            where: {
              unidadId,
              OR: [{ anio: { gt: anio } }, { anio, mes: { gt: mes } }],
            },
          })
        )
          throw new ApiError(409, "Ya existen lecturas posteriores");
        const previous = await tx.lecturaAgua.findUnique({
          where: {
            unidadId_mes_anio: { unidadId, ...previousPeriod(mes, anio) },
          },
        });
        if (!previous && data.lecturaAnterior === undefined)
          throw new ApiError(
            400,
            "Indica la lectura anterior real para el primer registro de este medidor",
          );
        if (
          previous &&
          data.lecturaAnterior !== undefined &&
          data.lecturaAnterior !== previous.lecturaActual
        )
          throw new ApiError(
            409,
            "La lectura anterior no coincide con el período previo",
          );
        const lecturaAnterior =
            previous?.lecturaActual ?? data.lecturaAnterior!,
          lecturaActual = data.lectura ?? current.lectura;
        if (lecturaActual < lecturaAnterior)
          throw new ApiError(
            400,
            "La lectura no puede ser menor que la anterior",
          );
        const values = {
          unidadId,
          mes,
          anio,
          lecturaAnterior,
          lecturaActual,
          consumoM3:
            Math.round((lecturaActual - lecturaAnterior) * 1000) / 1000,
        };
        await tx.lecturaAgua.upsert({
          where: key,
          create: values,
          update: values,
        });
      }
      await audit(
        tx,
        access.user.id,
        data.aprobar ? "LECTURA_OCR_APROBADA" : "LECTURA_OCR_RECHAZADA",
        id,
        { lectura: data.lectura ?? current.lectura },
      );
      return tx.lecturaPropuesta.update({
        where: { id },
        data: { estado: data.aprobar ? "APROBADA" : "RECHAZADA" },
      });
    });
    return NextResponse.json({ id: result.id, estado: result.estado });
  } catch (error) {
    return apiError(error);
  }
}

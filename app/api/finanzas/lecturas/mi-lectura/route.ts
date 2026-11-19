import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, ApiError, requireRoles } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { getResidentContext, assertResidentUnit } from "@/lib/resident-access";

function currentPeriod() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/La_Paz",
    month: "numeric",
    year: "numeric",
  }).formatToParts(new Date());
  return {
    mes: Number(parts.find((part) => part.type === "month")?.value),
    anio: Number(parts.find((part) => part.type === "year")?.value),
  };
}

export async function GET() {
  try {
    const access = await requireRoles("Propietario", "Inquilino");
    if (access.response) return access.response;
    const context = await getResidentContext(prisma, access.user.id);
    const { mes, anio } = currentPeriod();
    const ids = context.units.map((unit) => unit.unidadId);
    const units = await prisma.unidad.findMany({
      where: { id: { in: ids }, tipoUnidad: { not: "AREA_COMUN" } },
      select: { id: true, numeroNombre: true, medidorAgua: true },
      orderBy: { numeroNombre: "asc" },
    });
    const pending = await prisma.lecturaPropuesta.findMany({
      where: { unidadId: { in: ids }, mes, anio, estado: "PENDIENTE" },
      select: { unidadId: true, lectura: true },
    });
    const official = await prisma.lecturaAgua.findMany({
      where: { unidadId: { in: ids }, mes, anio },
      select: { unidadId: true, lecturaActual: true },
    });
    const submitted = new Map(pending.map((item) => [item.unidadId, item.lectura]));
    const recorded = new Map(official.map((item) => [item.unidadId, item.lecturaActual]));
    return NextResponse.json({
      periodo: { mes, anio },
      unidades: units.map((unit) => ({
        ...unit,
        enviada: submitted.has(unit.id),
        lecturaEnviada: submitted.get(unit.id) ?? null,
        registrada: recorded.has(unit.id),
        lecturaRegistrada: recorded.get(unit.id) ?? null,
      })),
    });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const access = await requireRoles("Propietario", "Inquilino");
    if (access.response) return access.response;
    const data = z.object({
      unidadId: z.string().min(1),
      lectura: z.number().finite().min(0).max(100000000),
    }).strict().parse(await req.json());
    const context = await getResidentContext(prisma, access.user.id);
    assertResidentUnit(context, data.unidadId);
    const unit = await prisma.unidad.findUnique({ where: { id: data.unidadId } });
    if (!unit || unit.tipoUnidad === "AREA_COMUN")
      throw new ApiError(404, "No se encontró el medidor de esa unidad");

    const { mes, anio } = currentPeriod();
    if (await prisma.lecturaAgua.findUnique({
      where: { unidadId_mes_anio: { unidadId: unit.id, mes, anio } },
    })) throw new ApiError(409, "La lectura de este mes ya fue registrada por administración");

    const existing = await prisma.lecturaPropuesta.findFirst({
      where: { unidadId: unit.id, mes, anio, estado: "PENDIENTE" },
      select: { id: true },
    });
    if (existing) throw new ApiError(409, "Ya enviaste una lectura pendiente para este mes");

    const proposal = await prisma.lecturaPropuesta.create({
      data: {
        unidadId: unit.id,
        mes,
        anio,
        lectura: data.lectura,
        confianza: 100,
        texto: "Lectura ingresada manualmente por residente",
        foto: "",
        motivoRevision: "Pendiente de verificación por administración",
      },
      select: { id: true },
    });
    return NextResponse.json({ id: proposal.id, message: "Lectura enviada para revisión" }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}

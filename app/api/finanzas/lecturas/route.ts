import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRoles, apiError, ApiError } from "@/lib/api";
import { serializable } from "@/lib/transaction";
import { PeriodoSchema, LecturaAguaSchema } from "@/types/finanzas";

const previousPeriod = (mes: number, anio: number) =>
  mes === 1 ? { mes: 12, anio: anio - 1 } : { mes: mes - 1, anio };

export async function GET(req: Request) {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    const params = new URL(req.url).searchParams;
    const { mes, anio } = PeriodoSchema.parse({
      mes: Number(params.get("mes")),
      anio: Number(params.get("anio")),
    });
    const [unidades, actuales, anteriores] = await Promise.all([
      prisma.unidad.findMany({
        where: { tipoUnidad: { not: "AREA_COMUN" } },
        orderBy: [{ bloque: "asc" }, { piso: "asc" }, { numeroNombre: "asc" }],
      }),
      prisma.lecturaAgua.findMany({ where: { mes, anio } }),
      prisma.lecturaAgua.findMany({ where: previousPeriod(mes, anio) }),
    ]);
    return NextResponse.json(
      unidades.map((unidad) => {
        const actual = actuales.find((l) => l.unidadId === unidad.id);
        if (actual) return { ...actual, unidad, esBorrador: false };
        const previa = anteriores.find((l) => l.unidadId === unidad.id);
        const lecturaAnterior = previa?.lecturaActual ?? 0;
        return {
          unidadId: unidad.id,
          unidad,
          mes,
          anio,
          lecturaAnterior,
          lecturaActual: lecturaAnterior,
          consumoM3: 0,
          esBorrador: true,
          faltaLecturaAnterior: !previa,
        };
      }),
    );
  } catch (error) {
    return apiError(error);
  }
}
export async function POST(req: Request) {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    const lecturas = z
      .array(LecturaAguaSchema)
      .min(1)
      .max(10000)
      .parse(await req.json());
    const keys = lecturas.map((l) => l.unidadId + ":" + l.mes + ":" + l.anio);
    if (new Set(keys).size !== keys.length)
      throw new ApiError(400, "Hay lecturas duplicadas en el envío");
    const count = await serializable(async (tx) => {
      for (const data of lecturas) {
        const { unidadId, mes, anio } = data;
        const unit = await tx.unidad.findUnique({
          where: { id: unidadId },
          select: { tipoUnidad: true },
        });
        if (!unit || unit.tipoUnidad === "AREA_COMUN")
          throw new ApiError(
            400,
            "La lectura debe corresponder a una unidad residencial registrada",
          );
        const key = { unidadId_mes_anio: { unidadId, mes, anio } };
        const actual = await tx.lecturaAgua.findUnique({ where: key });
        if (
          actual &&
          actual.lecturaAnterior === data.lecturaAnterior &&
          actual.lecturaActual === data.lecturaActual
        )
          continue;
        const billed = await tx.expensa.findUnique({ where: key });
        if (billed)
          throw new ApiError(
            409,
            "No se pueden modificar lecturas de expensas ya emitidas",
          );
        const previous = await tx.lecturaAgua.findUnique({
          where: {
            unidadId_mes_anio: { unidadId, ...previousPeriod(mes, anio) },
          },
        });
        if (previous && data.lecturaAnterior !== previous.lecturaActual)
          throw new ApiError(
            409,
            "La lectura anterior cambió. Recarga los datos",
          );
        const next = await tx.lecturaAgua.findFirst({
          where: {
            unidadId,
            OR: [{ anio: { gt: anio } }, { anio, mes: { gt: mes } }],
          },
        });
        if (next)
          throw new ApiError(
            409,
            "Ya existen lecturas posteriores; revisa la secuencia antes de modificar este mes",
          );
        const values = {
          ...data,
          consumoM3:
            Math.round((data.lecturaActual - data.lecturaAnterior) * 1000) /
            1000,
        };
        await tx.lecturaAgua.upsert({
          where: key,
          create: values,
          update: values,
        });
      }
      return lecturas.length;
    });
    return NextResponse.json({ success: true, guardadas: count });
  } catch (error) {
    return apiError(error);
  }
}

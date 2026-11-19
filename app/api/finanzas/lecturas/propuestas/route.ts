import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRoles, apiError, ApiError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { PhotoSchema } from "@/types/automatizacion";
import { PeriodoSchema } from "@/types/finanzas";
import { consumptionWarning, previousPeriod } from "@/lib/automation-policy";
import { automationConfig } from "@/lib/automation";
export async function GET() {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    return NextResponse.json(
      await prisma.lecturaPropuesta.findMany({
        where: { estado: "PENDIENTE" },
        select: {
          id: true,
          unidadId: true,
          mes: true,
          anio: true,
          lectura: true,
          confianza: true,
          texto: true,
          motivoRevision: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }).then((items) => items.map(({ texto, ...item }) => ({
        ...item,
        texto,
        esManual: texto === "Lectura ingresada manualmente por residente",
      }))),
    );
  } catch (error) {
    return apiError(error);
  }
}
export async function POST(req: Request) {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    const data = PeriodoSchema.extend({
      unidadId: z.string().min(1),
      lectura: z.number().min(0).max(100000000),
      confianza: z.number().min(0).max(100),
      texto: z.string().max(10000),
      foto: PhotoSchema,
    })
      .strict()
      .parse(await req.json());
    const unit = await prisma.unidad.findUnique({
      where: { id: data.unidadId },
    });
    if (!unit) throw new ApiError(404, "Unidad no encontrada");
    if (unit.tipoUnidad === "AREA_COMUN")
      throw new ApiError(
        400,
        "Selecciona un medidor interno de una unidad residencial",
      );
    const previous = await prisma.lecturaAgua.findUnique({
      where: {
        unidadId_mes_anio: {
          unidadId: data.unidadId,
          ...previousPeriod(data.mes, data.anio),
        },
      },
    });
    const config = await automationConfig(),
      consumption = data.lectura - (previous?.lecturaActual ?? 0);
    const warnings: string[] = [
      "Confirmar visualmente el número antes de guardar",
    ];
    if (!previous)
      warnings.push(
        "Primer registro: indicar la lectura anterior real del medidor",
      );
    if (data.confianza < 85) warnings.push("Reconocimiento con baja confianza");
    if (consumption < 0) warnings.push("Lectura menor que la anterior");
    if (
      previous &&
      consumptionWarning(
        consumption,
        previous.consumoM3,
        config.umbralConsumoPorcentaje,
      )
    )
      warnings.push("Consumo superior al umbral configurado");
    return NextResponse.json(
      await prisma.lecturaPropuesta.create({
        data: { ...data, motivoRevision: warnings.join(". ") },
      }),
      { status: 201 },
    );
  } catch (error) {
    return apiError(error);
  }
}

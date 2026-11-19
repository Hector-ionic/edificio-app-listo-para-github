import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRoles, apiError } from "@/lib/api";
import {
  getResidentContext,
  residentExpenseWhere,
} from "@/lib/resident-access";
import { receiptMetadata } from "@/lib/expense-receipts";
import { PeriodoSchema } from "@/types/finanzas";
import { currentRentalWhere } from "@/lib/rental-period";

export async function GET(req: Request) {
  try {
    const access = await requireRoles("Admin", "Propietario", "Inquilino");
    if (access.response) return access.response;
    const params = new URL(req.url).searchParams;
    const period = PeriodoSchema.partial().parse({
      ...(params.has("mes") ? { mes: Number(params.get("mes")) } : {}),
      ...(params.has("anio") ? { anio: Number(params.get("anio")) } : {}),
    });
    const unidadId = params.get("unidadId");
    const context =
      access.user.role === "Admin"
        ? null
        : await getResidentContext(prisma, access.user.id);
    const where: Prisma.ExpensaWhereInput = {
      AND: [
        { ...period, ...(unidadId ? { unidadId } : {}) },
        ...(context ? [residentExpenseWhere(context)] : []),
      ],
    };
    const expenses = await prisma.expensa.findMany({
      where,
      select: {
        id: true,
        mes: true,
        anio: true,
        montoAgua: true,
        cargoFijoAgua: true,
        tarifaAguaM3: true,
        montoMantenimiento: true,
        montoTotal: true,
        fechaVencimiento: true,
        desglose: true,
        unidad: {
          select: {
            numeroNombre: true,
            medidorAgua: true,
            alquileres: {
              where: currentRentalWhere(),
              select: { responsableExpensas: true, acuerdoExpensas: true },
              take: 1,
            },
          },
        },
        lecturaAgua: true,
        comprobantes: {
          where:
            access.user.role === "Inquilino"
              ? { usuarioId: access.user.id }
              : {},
          select: receiptMetadata,
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: [
        { anio: "desc" },
        { mes: "desc" },
        { unidad: { numeroNombre: "asc" } },
      ],
    });
    return NextResponse.json(expenses);
  } catch (error) {
    return apiError(error);
  }
}

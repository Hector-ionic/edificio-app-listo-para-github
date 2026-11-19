import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { apiError, ApiError, requireRoles } from "@/lib/api";
import { serializable } from "@/lib/transaction";
import { storedDate } from "@/lib/dates";
import { GastoComunSchema } from "@/types/gastos-comunes";
import { PeriodoSchema } from "@/types/finanzas";
import type { Prisma } from "@prisma/client";

async function editable(tx: Prisma.TransactionClient, mes: number, anio: number) {
  await tx.$queryRaw`SELECT id FROM "configuracion_expensas" ORDER BY id FOR UPDATE`;
  if (await tx.expensa.count({ where: { mes, anio } })) throw new ApiError(409, "Este mes ya tiene cálculos publicados. Sus gastos se conservan para mantener el historial.");
}
export async function GET(req: Request) {
  try {
    const access = await requireRoles("Admin"); if (access.response) return access.response;
    const p = new URL(req.url).searchParams;
    const period = PeriodoSchema.parse({ mes: Number(p.get("mes")), anio: Number(p.get("anio")) });
    const [gastos, publicados, unidades] = await Promise.all([
      prisma.gastoComun.findMany({ where: period, orderBy: [{ fecha: "asc" }, { id: "asc" }] }),
      prisma.expensa.count({ where: period }),
      prisma.unidad.findMany({ where: { tipoUnidad: { not: "AREA_COMUN" } }, select: { id: true, numeroNombre: true, coeficienteExpensas: true }, orderBy: { numeroNombre: "asc" } }),
    ]);
    return NextResponse.json({ gastos, publicado: publicados > 0, unidades });
  } catch (error) { return apiError(error); }
}
export async function POST(req: Request) {
  try {
    const access = await requireRoles("Admin"); if (access.response) return access.response;
    const value = GastoComunSchema.parse(await req.json());
    const row = await serializable(async tx => {
      await editable(tx, value.mes, value.anio);
      return tx.gastoComun.create({ data: { ...value, fecha: storedDate(value.fecha) } });
    });
    return NextResponse.json(row, { status: 201 });
  } catch (error) { return apiError(error); }
}
export async function PUT(req: Request) {
  try {
    const access = await requireRoles("Admin"); if (access.response) return access.response;
    const { id, ...value } = GastoComunSchema.extend({ id: z.string().min(1) }).parse(await req.json());
    const row = await serializable(async tx => {
      const old = await tx.gastoComun.findUnique({ where: { id } });
      if (!old) throw new ApiError(404, "Gasto no encontrado");
      await editable(tx, old.mes, old.anio); await editable(tx, value.mes, value.anio);
      return tx.gastoComun.update({ where: { id }, data: { ...value, fecha: storedDate(value.fecha) } });
    });
    return NextResponse.json(row);
  } catch (error) { return apiError(error); }
}
export async function DELETE(req: Request) {
  try {
    const access = await requireRoles("Admin"); if (access.response) return access.response;
    const { id } = z.object({ id: z.string().min(1) }).strict().parse(await req.json());
    await serializable(async tx => {
      const row = await tx.gastoComun.findUnique({ where: { id } });
      if (!row) throw new ApiError(404, "Gasto no encontrado");
      await editable(tx, row.mes, row.anio); await tx.gastoComun.delete({ where: { id } });
    });
    return NextResponse.json({ eliminado: true });
  } catch (error) { return apiError(error); }
}

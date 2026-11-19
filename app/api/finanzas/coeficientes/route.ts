import { NextResponse } from "next/server";
import { apiError, requireRoles } from "@/lib/api";
import { serializable } from "@/lib/transaction";
import { CoeficienteSchema } from "@/types/gastos-comunes";
export async function PUT(req: Request) {
  try {
    const access = await requireRoles("Admin"); if (access.response) return access.response;
    const { unidadId, coeficienteExpensas } = CoeficienteSchema.parse(await req.json());
    const row = await serializable(async tx => {
      await tx.$queryRaw`SELECT id FROM "configuracion_expensas" ORDER BY id FOR UPDATE`;
      return tx.unidad.update({ where: { id: unidadId, tipoUnidad: { not: "AREA_COMUN" } }, data: { coeficienteExpensas }, select: { id: true, coeficienteExpensas: true } });
    });
    return NextResponse.json(row);
  } catch (error) { return apiError(error); }
}

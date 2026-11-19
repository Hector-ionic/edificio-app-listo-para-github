import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles, apiError } from "@/lib/api";
import { serializable } from "@/lib/transaction";
import { DEFAULT_FINANCIAL_CONFIG } from "@/lib/finanzas";
import { ConfiguracionFinancieraSchema } from "@/types/finanzas";

export async function GET() {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    const config = await prisma.configuracionFinanciera.findFirst({
      orderBy: { id: "asc" },
    });
    return NextResponse.json(config ?? DEFAULT_FINANCIAL_CONFIG);
  } catch (error) {
    return apiError(error);
  }
}
export async function PUT(req: Request) {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    const parsed = ConfiguracionFinancieraSchema.parse(await req.json());
    const data = {
      ...parsed,
      fechaAprobacion: new Date(parsed.fechaAprobacion + "T00:00:00.000Z"),
    };
    const config = await serializable(async (tx) => {
      const current = await tx.configuracionFinanciera.findFirst({
        orderBy: { id: "asc" },
      });
      return current
        ? tx.configuracionFinanciera.update({ where: { id: current.id }, data })
        : tx.configuracionFinanciera.create({
            data: { id: "global", ...data },
          });
    });
    return NextResponse.json(config);
  } catch (error) {
    return apiError(error);
  }
}

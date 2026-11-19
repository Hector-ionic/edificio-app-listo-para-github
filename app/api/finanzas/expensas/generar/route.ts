import { NextResponse } from "next/server";
import { requireRoles, apiError } from "@/lib/api";
import { PeriodoSchema } from "@/types/finanzas";
import { issueExpenses } from "@/lib/expense-issuance";
export async function POST(req: Request) {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    const { mes, anio } = PeriodoSchema.parse(await req.json());
    return NextResponse.json({
      success: true,
      ...(await issueExpenses(mes, anio)),
      message:
        "Cálculos mensuales publicados y avisados a los residentes. Los ya publicados conservan sus importes. El pago se realiza con administración.",
    });
  } catch (error) {
    return apiError(error);
  }
}

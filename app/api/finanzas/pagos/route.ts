import { NextResponse } from "next/server";
import { apiError, requireRoles } from "@/lib/api";

async function disabled() {
  try {
    const access = await requireRoles("Admin", "Propietario", "Inquilino");
    if (access.response) return access.response;
    return NextResponse.json(
      {
        error:
          "El sistema no registra ni procesa pagos. Acude a administración y adjunta el comprobante en el historial de documentos.",
        comprobantesUrl: "/api/finanzas/comprobantes",
      },
      { status: 410 },
    );
  } catch (error) {
    return apiError(error);
  }
}
export const GET = disabled;
export const POST = disabled;
export const PUT = disabled;
export const PATCH = disabled;
export const DELETE = disabled;

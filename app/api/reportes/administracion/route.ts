import { NextResponse } from "next/server";
import { ApiError, apiError, requireRoles } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { adminReportCsv, buildAdminReport } from "@/lib/admin-reports";
import { renderAdminReportPdf } from "@/lib/admin-report-pdf";

export const runtime = "nodejs";
export const maxDuration = 60;
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

export async function GET(request: Request) {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;

    const params = new URL(request.url).searchParams;
    const format = params.get("formato") || "json";
    if (!["json", "csv", "pdf"].includes(format)) {
      throw new ApiError(400, "Selecciona JSON, CSV o PDF.");
    }
    const report = await buildAdminReport(prisma, params);
    if (format === "json") return NextResponse.json(report, { headers });

    const period = `${report.fechaDesde}-${report.fechaHasta}`;
    if (format === "csv") {
      return new Response(adminReportCsv(report), {
        headers: {
          ...headers,
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="habinexo-${report.tipo}-${period}.csv"`,
        },
      });
    }
    const bytes = await renderAdminReportPdf(report);
    return new Response(new Uint8Array(bytes), {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="habinexo-${report.tipo}-${period}.pdf"`,
      },
    });
  } catch (error) {
    return apiError(error);
  }
}

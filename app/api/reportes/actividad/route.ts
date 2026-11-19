import { NextResponse } from "next/server"
import { requireRoles, apiError, ApiError } from "@/lib/api"
import { prisma } from "@/lib/prisma"
import { ActivityPeriodSchema, activityReport, activityPdf } from "@/lib/activity-report"
export const runtime = "nodejs"
export async function GET(request: Request) {
  try {
    const access = await requireRoles("Admin"); if (access.response) return access.response
    const params = new URL(request.url).searchParams
    const input = ActivityPeriodSchema.parse({ fechaDesde: params.get("fechaDesde"), fechaHasta: params.get("fechaHasta") })
    const format = params.get("formato") || "json"; if (!["json", "pdf"].includes(format)) throw new ApiError(400, "Selecciona JSON o PDF")
    const data = await activityReport(prisma, input.fechaDesde, input.fechaHasta)
    const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" }
    if (format === "json") return NextResponse.json(data, { headers })
    return new Response(new Uint8Array(await activityPdf(data)), { headers: { ...headers, "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="actividad-${input.fechaDesde}-${input.fechaHasta}.pdf"` } })
  } catch (error) { return apiError(error) }
}

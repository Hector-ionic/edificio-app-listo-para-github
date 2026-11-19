import { NextResponse } from "next/server"
import { ApiError, apiError } from "@/lib/api"
import { prisma } from "@/lib/prisma"
import { requireRentalReader } from "@/lib/rental-access"
import { rentalReportData, rentalReportCsv } from "@/lib/rental-reports"
import { renderRentalReportPdf } from "@/lib/rental-report-pdf"

export const runtime = "nodejs"
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" }

export async function GET(request: Request) {
  try {
    const user = await requireRentalReader()
    const params = new URL(request.url).searchParams
    const format = params.get("formato") || "json"
    if (!["json", "pdf", "csv"].includes(format)) throw new ApiError(400, "Selecciona JSON, PDF o CSV")
    const report = await rentalReportData(prisma, user, params)
    if (format === "json") return NextResponse.json(report, { headers })
    const type = format === "pdf" ? "application/pdf" : "text/csv; charset=utf-8"
    const body = format === "pdf" ? new Uint8Array(await renderRentalReportPdf(report)) : rentalReportCsv(report)
    return new Response(body, { headers: { ...headers, "Content-Type": type,
      "Content-Disposition": `attachment; filename="habinexo-alquileres-${report.fechaCorte}.${format}"` } })
  } catch (error) { return apiError(error) }
}

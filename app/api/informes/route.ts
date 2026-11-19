import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles, apiError } from "@/lib/api";
import { PeriodoSchema } from "@/types/finanzas";
import {
  generateMonthlyReport,
  monthlyReportData,
} from "@/lib/monthly-reports";
import { csvCell } from "@/lib/automation-policy";
import { renderMonthlyReportPdf } from "@/lib/monthly-report-pdf";
export const runtime = "nodejs";
export const maxDuration = 120;
export async function POST(req: Request) {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    const { mes, anio } = PeriodoSchema.parse(await req.json());
    return NextResponse.json(await generateMonthlyReport(mes, anio));
  } catch (error) {
    return apiError(error);
  }
}
export async function GET(req: Request) {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    const p = new URL(req.url).searchParams;
    if (!p.has("mes") && !p.has("anio") && !p.has("formato"))
      return NextResponse.json(
        await prisma.informeMensual.findMany({
          orderBy: [{ anio: "desc" }, { mes: "desc" }],
          take: 36,
          select: { id: true, mes: true, anio: true, updatedAt: true },
        }),
      );
    const { mes, anio } = PeriodoSchema.parse({
      mes: Number(p.get("mes")),
      anio: Number(p.get("anio")),
    });
    const data = await monthlyReportData(mes, anio);
    if (p.get("formato") === "pdf") {
      const bytes = await renderMonthlyReportPdf(data);
      return new Response(new Uint8Array(bytes), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition":
            'attachment; filename="habinexo-expensas-' +
            anio +
            "-" +
            String(mes).padStart(2, "0") +
            '.pdf"',
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (p.get("formato") !== "csv")
      return NextResponse.json({ mes, anio, datos: data });
    const lines = [
      ["Reporte mensual de expensas", mes + "/" + anio],
      ["Alcance", data.alcance],
      ["Indicador", "Valor"],
      ["Importe orientativo total (Bs)", data.totalCalculado],
      ["Agua por consumo (Bs)", data.aguaVariable],
      ["Cargos fijos de agua distribuidos (Bs)", data.cargosFijosAgua],
      ["Gastos comunes distribuidos (Bs)", data.gastosDistribuidos],
      ["Gastos comunes aprobados del mes (Bs)", data.gastosAprobados],
      ["Consumo registrado (m3)", data.consumoM3],
      ["Lecturas pendientes", data.lecturasPendientes],
      ["Comprobantes recibidos", data.comprobantes.recibidos],
      ["Comprobantes archivados", data.comprobantes.archivados],
      [
        "Comprobantes pendientes de revisión",
        data.comprobantes.pendientesRevision,
      ],
      [],
      [
        "Servicio",
        "Detalle",
        "Importe del edificio (Bs)",
        "Respaldo",
        "Aprobado",
      ],
      ...data.gastos.map((g) => [
        g.servicio,
        g.descripcion,
        g.monto,
        g.referencia ?? "",
        g.aprobado ? "Sí" : "No",
      ]),
      [],
      [
        "Unidad",
        "Consumo (m3)",
        "Agua por consumo (Bs)",
        "Parte fija de agua (Bs)",
        "Gastos comunes (Bs)",
        "Importe orientativo (Bs)",
        "Comprobantes",
        "Archivados",
        "Pendientes de revisión",
        "Requieren corrección",
      ],
      ...data.unidades.map((u) => [
        u.unidad,
        u.consumoM3 ?? "Sin lectura",
        u.aguaVariable,
        u.cargoFijoAgua,
        u.gastosComunes,
        u.importeOrientativo,
        u.comprobantes,
        u.archivados,
        u.pendientesRevision,
        u.requierenCorreccion,
      ]),
    ];
    return new Response(
      "\uFEFF" + lines.map((row) => row.map(csvCell).join(",")).join("\r\n"),
      {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition":
            'attachment; filename="expensas-' +
            anio +
            "-" +
            String(mes).padStart(2, "0") +
            '.csv"',
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    return apiError(error);
  }
}

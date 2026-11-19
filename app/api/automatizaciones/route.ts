import { NextResponse } from "next/server";
import { requireRoles, apiError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { automationConfig, runAutomationCycle } from "@/lib/automation";
import { AutomationConfigSchema } from "@/types/automatizacion";
import { audit } from "@/lib/notifications";
export async function GET() {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    const [config, tareas, respaldos, informes, borradores, auditoria] =
      await Promise.all([
        automationConfig(),
        prisma.tareaAutomatica.findMany({
          where: { tipo: { not: "CONCILIACION" } },
          orderBy: { updatedAt: "desc" },
          take: 100,
        }),
        prisma.respaldo.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
        prisma.informeMensual.findMany({
          orderBy: [{ anio: "desc" }, { mes: "desc" }],
          take: 24,
        }),
        prisma.borradorExpensa.findMany({
          where: {
            estado: { not: "EMITIDA" },
            unidad: { tipoUnidad: { not: "AREA_COMUN" } },
          },
          include: { unidad: { select: { numeroNombre: true } } },
          take: 200,
        }),
        prisma.eventoAuditoria.findMany({
          orderBy: { createdAt: "desc" },
          take: 40,
        }),
      ]);
    return NextResponse.json({
      config,
      tareas,
      respaldos,
      informes,
      borradores: borradores.map((draft) => ({
        ...draft,
        montoAgua: null,
        montoBase: 0,
        montoTotal: null,
        estado: draft.estado === "LISTA" ? "PENDIENTE_CALCULO" : draft.estado,
      })),
      auditoria,
      integraciones: {
        correo: !!(process.env.SMTP_USER && process.env.SMTP_PASS),
        respaldos:
          !!process.env.BACKUP_ENCRYPTION_KEY &&
          (!process.env.VERCEL || !!process.env.BLOB_READ_WRITE_TOKEN),
        dominio: process.env.NEXT_PUBLIC_APP_URL || null,
        frecuencia: process.env.VERCEL ? "diaria" : "continua",
        motorActivo:
          !!config.ultimoLatido &&
          Date.now() - config.ultimoLatido.getTime() <
            (process.env.VERCEL ? 48 * 60 * 60 * 1000 : 180000),
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
export async function PUT(req: Request) {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    const data = AutomationConfigSchema.parse(await req.json());
    const result = await prisma.$transaction(async (tx) => {
      const config = await tx.configuracionAutomatizacion.upsert({
        where: { id: "global" },
        create: { id: "global", ...data },
        update: data,
      });
      await audit(
        tx,
        access.user.id,
        "AUTOMATIZACION_CONFIGURADA",
        "global",
        data,
      );
      return config;
    });
    return NextResponse.json(result);
  } catch (error) {
    return apiError(error);
  }
}
export async function POST() {
  try {
    const access = await requireRoles("Admin");
    if (access.response) return access.response;
    return NextResponse.json(await runAutomationCycle());
  } catch (error) {
    return apiError(error);
  }
}

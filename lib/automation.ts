import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DEFAULT_AUTOMATION } from "@/types/automatizacion";
import { currentPeriod, previousPeriod } from "@/lib/automation-policy";
import { todayInBolivia } from "@/lib/dates";
import { runAutomationJob, WaitForData } from "@/lib/automation-jobs";
import { adminIds, notifyUsers } from "@/lib/notifications";
export async function automationConfig() {
  return prisma.configuracionAutomatizacion.upsert({
    where: { id: "global" },
    create: { id: "global", ...DEFAULT_AUTOMATION },
    update: {},
  });
}
export async function enqueue(
  clave: string,
  tipo: string,
  datos: Prisma.InputJsonValue,
) {
  return prisma.tareaAutomatica.upsert({
    where: { clave },
    create: { clave, tipo, datos },
    update: {},
  });
}
export async function planAutomations(now = new Date()) {
  const config = await automationConfig();
  await prisma.configuracionAutomatizacion.update({
    where: { id: "global" },
    data: { ultimoLatido: now },
  });
  if (!config.activa) return config;
  const dia = todayInBolivia(now),
    period = currentPeriod(now),
    month = period.anio + "-" + period.mes;
  if (config.expensasAutomaticas && Number(dia.slice(-2)) >= config.diaEmision)
    await enqueue("expensas:" + month, "EXPENSAS", period);
  await enqueue("recordatorios:" + dia, "RECORDATORIOS", { dia });
  if (config.mantenimientoAutomatico)
    await enqueue("mantenimiento:" + dia, "MANTENIMIENTO", { dia });
  if (config.informesAutomaticos)
    await enqueue(
      "informe:" + month,
      "INFORME",
      previousPeriod(period.mes, period.anio),
    );
  if (config.respaldosAutomaticos)
    await enqueue("respaldo:" + dia, "RESPALDO", {});
  if (config.correoAutomatico) {
    const pending = await prisma.notificacion.findMany({
      where: {
        correoEnviadoEn: null,
        tipo: { not: "PAGO" },
        createdAt: { gte: new Date(now.getTime() - 7 * 86400000) },
      },
      take: 100,
      orderBy: { createdAt: "desc" },
    });
    for (const n of pending)
      await enqueue("correo:" + n.id, "CORREO", { id: n.id });
  }
  return config;
}
export async function runAutomationCycle() {
  const started = Date.now(),
    config = await planAutomations();
  if (!config.activa) return { activa: false, procesadas: 0 };
  const allowed = [
    "RECORDATORIOS",
    ...(config.expensasAutomaticas ? ["EXPENSAS"] : []),
    ...(config.mantenimientoAutomatico ? ["MANTENIMIENTO"] : []),
    ...(config.informesAutomaticos ? ["INFORME"] : []),
    ...(config.respaldosAutomaticos ? ["RESPALDO"] : []),
    ...(config.correoAutomatico ? ["CORREO"] : []),
  ];
  let processed = 0;
  while (processed < 8 && Date.now() - started < 20000) {
    const now = new Date();
    const job = await prisma.tareaAutomatica.findFirst({
      where: {
        tipo: { in: allowed },
        OR: [
          { estado: "PENDIENTE", ejecutarEn: { lte: now } },
          { estado: "EN_PROCESO", leaseHasta: { lt: now } },
        ],
      },
      orderBy: [{ ejecutarEn: "asc" }, { createdAt: "asc" }],
    });
    if (!job) break;
    const leaseToken = randomUUID();
    const claim = await prisma.tareaAutomatica.updateMany({
      where: {
        id: job.id,
        estado: job.estado,
        leaseToken: job.leaseToken,
        updatedAt: job.updatedAt,
      },
      data: {
        estado: "EN_PROCESO",
        leaseToken,
        leaseHasta: new Date(Date.now() + 600000),
        intentos: { increment: 1 },
      },
    });
    if (!claim.count) continue;
    try {
      const result = await runAutomationJob(
        job.tipo,
        job.datos,
        config,
        job.clave,
      );
      await prisma.tareaAutomatica.updateMany({
        where: { id: job.id, leaseToken },
        data: {
          estado: "COMPLETADA",
          resultado: result as Prisma.InputJsonValue,
          terminadaEn: new Date(),
          ultimoError: null,
          leaseHasta: null,
          leaseToken: null,
        },
      });
    } catch (error) {
      const waiting = error instanceof WaitForData;
      const attempts = job.intentos + 1,
        failed = !waiting && attempts >= 5;
      const message =
        error instanceof Error ? error.message : "Error de ejecución";
      await prisma.tareaAutomatica.updateMany({
        where: { id: job.id, leaseToken },
        data: {
          estado: failed ? "ERROR" : "PENDIENTE",
          intentos: waiting ? job.intentos : attempts,
          ejecutarEn: new Date(
            Date.now() +
              (waiting
                ? 900000
                : Math.min(3600000, 60000 * 2 ** Math.min(attempts, 5))),
          ),
          ultimoError: message.slice(0, 500),
          leaseHasta: null,
          leaseToken: null,
        },
      });
      if (failed)
        await notifyUsers(
          prisma,
          await adminIds(),
          "tarea-error:" + job.id,
          "Una automatización necesita revisión",
          job.tipo + ": " + message.slice(0, 200),
          "/dashboard/admin/automatizaciones",
          "SISTEMA",
        );
    }
    processed++;
  }
  return { activa: true, procesadas: processed };
}

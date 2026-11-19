import type { ConfiguracionAutomatizacion, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { issueExpenses } from "@/lib/expense-issuance";
import {
  DAY,
  daysBetween,
  reminderBucket,
  nextMaintenanceDate,
} from "@/lib/automation-policy";
import { dateKey, storedDate, todayInBolivia } from "@/lib/dates";
import { adminIds, notifyUsers, ownerIds } from "@/lib/notifications";
import { serializable } from "@/lib/transaction";
import { generateMonthlyReport } from "@/lib/monthly-reports";
import { createDatabaseBackup } from "@/lib/backups";
import { sendEmail } from "@/lib/email";

export class WaitForData extends Error {}
const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export async function runAutomationJob(
  type: string,
  body: Prisma.JsonValue,
  config: ConfiguracionAutomatizacion,
  key: string,
) {
  const data = body as { mes: number; anio: number; dia: string; id: string };
  if (type === "EXPENSAS") {
    const result = await serializable(async (tx) => {
      const [units, readings, billed] = await Promise.all([
        tx.unidad.findMany({ where: { tipoUnidad: { not: "AREA_COMUN" } } }),
        tx.lecturaAgua.findMany({ where: { mes: data.mes, anio: data.anio } }),
        tx.expensa.findMany({ where: { mes: data.mes, anio: data.anio } }),
      ]);
      const fees = await tx.configuracionFinanciera.findFirst({
        orderBy: { id: "asc" },
      });
      const tariffReady = Boolean(
        fees?.tarifaConfirmada && fees.fuenteTarifa && fees.fechaAprobacion,
      );
      for (const unit of units) {
        const reading = readings.find((r) => r.unidadId === unit.id),
          issued = billed.find((e) => e.unidadId === unit.id);
        const values = {
          montoAgua: issued?.montoAgua ?? null,
          // El esquema conserva este campo obligatorio; cero no representa un cálculo previo.
          montoBase: issued?.montoMantenimiento ?? 0,
          montoTotal: issued?.montoTotal ?? null,
          estado: issued
            ? "EMITIDA"
            : !tariffReady
              ? "FALTA_TARIFA"
              : !reading
                ? "FALTA_LECTURA"
                : "PENDIENTE_CALCULO",
        };
        await tx.borradorExpensa.upsert({
          where: {
            unidadId_mes_anio: {
              unidadId: unit.id,
              mes: data.mes,
              anio: data.anio,
            },
          },
          create: {
            unidadId: unit.id,
            mes: data.mes,
            anio: data.anio,
            ...values,
          },
          update: values,
        });
      }
      return {
        missing: units.filter(
          (u) =>
            !billed.some((e) => e.unidadId === u.id) &&
            !readings.some((r) => r.unidadId === u.id),
        ).length,
        total: units.length,
        tariffReady,
        pending: units.filter(
          (unit) => !billed.some((expense) => expense.unidadId === unit.id),
        ).length,
      };
    });
    if (!result.total)
      throw new WaitForData(
        "Registra las unidades residenciales antes de preparar el cálculo",
      );
    if (!result.pending) return { generadas: 0, omitidas: result.total };
    if (!result.tariffReady) {
      if (config.recordatoriosLecturas)
        await notifyUsers(
          prisma,
          await adminIds(),
          "tarifas:" + data.anio + ":" + data.mes + ":" + todayInBolivia(),
          "Importes internos pendientes de confirmar",
          "Confirma la tarifa de agua, los cargos fijos y el criterio de gastos comunes con su respaldo de administración.",
          "/dashboard/admin/finanzas?tab=configuracion",
          "EXPENSA",
        );
      throw new WaitForData(
        "Falta confirmar los importes internos y su respaldo",
      );
    }
    if (result.missing) {
      if (config.recordatoriosLecturas)
        await notifyUsers(
          prisma,
          await adminIds(),
          "lecturas:" + data.anio + ":" + data.mes + ":" + todayInBolivia(),
          "Lecturas pendientes",
          result.missing +
            " unidades requieren lectura antes de publicar el cálculo mensual.",
          "/dashboard/admin/finanzas?tab=lecturas",
          "LECTURA",
        );
      throw new WaitForData(result.missing + " lecturas pendientes");
    }
    const issued = await issueExpenses(
      data.mes,
      data.anio,
      config.diasVencimiento,
    );
    const expenses = await prisma.expensa.findMany({
      where: { mes: data.mes, anio: data.anio },
    });
    for (const expense of expenses)
      await prisma.borradorExpensa.updateMany({
        where: { unidadId: expense.unidadId, mes: data.mes, anio: data.anio },
        data: {
          estado: "EMITIDA",
          montoAgua: expense.montoAgua,
          montoBase: expense.montoMantenimiento,
          montoTotal: expense.montoTotal,
        },
      });
    return issued;
  }
  if (type === "RECORDATORIOS") {
    data.dia = todayInBolivia();
    if (config.recordatoriosPagos) {
      const expenses = await prisma.expensa.findMany({
        include: { comprobantes: true },
      });
      for (const e of expenses) {
        if (
          e.comprobantes.some(
            (document) => document.estado !== "REQUIERE_CORRECCION",
          )
        )
          continue;
        const bucket = reminderBucket(
          e.fechaVencimiento,
          data.dia,
          config.diasAvisoVencimiento,
          config.diasEntreRecordatorios,
        );
        if (bucket)
          await notifyUsers(
            prisma,
            await ownerIds(prisma, e.unidadId),
            "recordatorio-expensa:" + e.id + ":" + bucket,
            e.comprobantes.length
              ? "Comprobante por corregir"
              : "Recordatorio del cálculo mensual",
            "Importe orientativo: Bs " +
              e.montoTotal.toFixed(2) +
              ". Fecha de atención en administración: " +
              dateKey(e.fechaVencimiento) +
              ". " +
              (e.comprobantes.length
                ? "Revisa las observaciones del documento y adjunta el respaldo corregido al historial."
                : "Realiza la gestión directamente en administración y adjunta el comprobante entregado allí para conservarlo en el historial."),
            "/dashboard/propietario/finanzas#comprobantes",
            "EXPENSA",
          );
      }
    }
    if (config.avisosReservas) {
      const tomorrow = new Date(storedDate(data.dia).getTime() + DAY);
      const reservations = await prisma.reserva.findMany({
        where: { estado: "APROBADA", fecha: tomorrow },
        include: { areaComun: true },
      });
      for (const r of reservations)
        await notifyUsers(
          prisma,
          await ownerIds(prisma, r.unidadId),
          "reserva-recordatorio:" + r.id,
          "Reserva para mañana",
          r.areaComun.nombre + " de " + r.horaInicio + " a " + r.horaFin,
          "/dashboard/propietario/reservas",
          "RESERVA",
        );
    }
    const incidents = await prisma.incidencia.findMany({
      where: {
        estado: { in: ["ABIERTA", "EN_PROCESO"] },
        createdAt: { lt: new Date(storedDate(data.dia).getTime() - 3 * DAY) },
      },
    });
    for (const i of incidents)
      await notifyUsers(
        prisma,
        [...(await adminIds()), ...(i.responsableId ? [i.responsableId] : [])],
        "incidencia-vencida:" + i.id + ":" + data.dia,
        "Incidencia pendiente de atención",
        i.titulo,
        "/dashboard/admin/operaciones",
        "INCIDENCIA",
      );
    return { dia: data.dia };
  }
  if (type === "MANTENIMIENTO") {
    data.dia = todayInBolivia();
    return serializable(async (tx) => {
      const plans = await tx.planMantenimiento.findMany({
        where: { activo: true, proximaFecha: { lte: storedDate(data.dia) } },
      });
      for (const plan of plans) {
        const task = await tx.tareaMantenimiento.upsert({
          where: {
            planId_fechaProgramada: {
              planId: plan.id,
              fechaProgramada: plan.proximaFecha,
            },
          },
          create: { planId: plan.id, fechaProgramada: plan.proximaFecha },
          update: {},
        });
        await tx.planMantenimiento.update({
          where: { id: plan.id },
          data: {
            proximaFecha: nextMaintenanceDate(
              plan.proximaFecha,
              plan.frecuenciaDias,
              data.dia,
            ),
          },
        });
        await notifyUsers(
          tx,
          [
            ...(await adminIds(tx)),
            ...(plan.responsableId ? [plan.responsableId] : []),
          ],
          "mantenimiento:" + task.id,
          "Mantenimiento programado",
          plan.equipo + ": " + plan.descripcion,
          "/dashboard/admin/operaciones",
          "MANTENIMIENTO",
        );
      }
      const overdue = await tx.tareaMantenimiento.findMany({
        where: {
          estado: "PENDIENTE",
          fechaProgramada: { lt: storedDate(data.dia) },
        },
        include: { plan: true },
      });
      for (const task of overdue)
        await notifyUsers(
          tx,
          await adminIds(tx),
          "mantenimiento-vencido:" + task.id + ":" + data.dia,
          "Mantenimiento vencido",
          task.plan.equipo,
          "/dashboard/admin/operaciones",
          "MANTENIMIENTO",
        );
      return { programados: plans.length, vencidos: overdue.length };
    });
  }
  if (type === "INFORME") {
    const report = await generateMonthlyReport(data.mes, data.anio);
    await notifyUsers(
      prisma,
      await adminIds(),
      "informe:" + report.id,
      "Informe mensual disponible",
      data.mes +
        "/" +
        data.anio +
        ": revisa el desglose de expensas, el consumo de agua, los comprobantes y la actividad residencial.",
      "/dashboard/admin/reportes",
      "INFORME",
    );
    return { id: report.id };
  }
  if (type === "RESPALDO") return createDatabaseBackup(key);
  if (type === "CONCILIACION") {
    return {
      omitida: true,
      motivo:
        "La conciliación bancaria está fuera del alcance del control de expensas",
    };
  }
  if (type === "CORREO") {
    if (!config.correoAutomatico)
      throw new WaitForData("Canal de correo desactivado");
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS)
      throw new WaitForData("Faltan credenciales SMTP");
    const notification = await prisma.notificacion.findUnique({
      where: { id: data.id },
      include: { usuario: true },
    });
    if (
      !notification ||
      notification.correoEnviadoEn ||
      !notification.usuario.activo
    )
      return { omitida: true };
    if (notification.tipo === "PAGO") {
      return {
        omitida: true,
        motivo: "Aviso anterior de cobranza fuera del alcance actual",
      };
    }
    if (notification.clave.startsWith("recordatorio-expensa:")) {
      const expense = await prisma.expensa.findUnique({
        where: { id: notification.clave.split(":")[1] },
        include: { comprobantes: true },
      });
      if (
        !expense ||
        expense.comprobantes.some(
          (document) => document.estado !== "REQUIERE_CORRECCION",
        )
      )
        return {
          omitida: true,
          motivo: "El respaldo documental ya está registrado",
        };
    }
    if (daysBetween(notification.createdAt, todayInBolivia()) > 7)
      return { omitida: true, motivo: "Aviso antiguo" };
    if (notification.usuario.email.endsWith("@edificio.local"))
      return { omitida: true, motivo: "Cuenta sin correo real" };
    const sent = await sendEmail({
      to: notification.usuario.email,
      subject: notification.titulo,
      html:
        "<h2>" +
        escapeHtml(notification.titulo) +
        "</h2><p>" +
        escapeHtml(notification.contenido) +
        "</p>",
    });
    if (!sent) throw new Error("El servidor SMTP no confirmó el envío");
    await prisma.notificacion.update({
      where: { id: notification.id },
      data: { correoEnviadoEn: new Date() },
    });
    return { enviado: true };
  }
  throw new Error("Tipo de tarea no reconocido");
}

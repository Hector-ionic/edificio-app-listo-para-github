import { ApiError } from "@/lib/api";
import { serializable } from "@/lib/transaction";
import {
  calculateExpense,
  distributeCommonExpense,
  money,
} from "@/lib/finanzas";
import { notifyUsers } from "@/lib/notifications";
import { residentUserIds } from "@/lib/resident-access";

export async function issueExpenses(mes: number, anio: number, dias = 10) {
  return serializable(async (tx) => {
    const unidades = await tx.unidad.findMany({
      where: { tipoUnidad: { not: "AREA_COMUN" } },
      select: { id: true, numeroNombre: true, coeficienteExpensas: true },
    });
    if (!unidades.length)
      throw new ApiError(
        400,
        "Registra las unidades residenciales antes de publicar el cálculo",
      );
    const existentes = await tx.expensa.findMany({
      where: { mes, anio },
      select: { unidadId: true },
    });
    const pendientes = unidades.filter(
      (unit) => !existentes.some((expense) => expense.unidadId === unit.id),
    );
    if (!pendientes.length)
      return { generadas: 0, omitidas: existentes.length };
    if (existentes.length)
      throw new ApiError(
        409,
        "Este período ya tiene cálculos publicados. Revisa con administración las unidades añadidas antes de redistribuir gastos históricos.",
      );
    const config = await tx.configuracionFinanciera.findFirst({
      orderBy: { id: "asc" },
    });
    if (
      !config?.tarifaConfirmada ||
      !config.fuenteTarifa ||
      !config.fechaAprobacion
    )
      throw new ApiError(
        400,
        "Confirma los importes internos y su respaldo en Tarifas y criterios antes de publicar",
      );
    // La edición de gastos usa la misma fila: no se publica mientras cambia el desglose del período.
    await tx.$queryRaw`SELECT id FROM "configuracion_expensas" WHERE id = ${config.id} FOR UPDATE`;
    const [lecturas, gastos] = await Promise.all([
      tx.lecturaAgua.findMany({ where: { mes, anio } }),
      tx.gastoComun.findMany({
        where: { mes, anio, aprobado: true },
        orderBy: { id: "asc" },
      }),
    ]);
    const missing = pendientes.filter(
      (unit) => !lecturas.some((reading) => reading.unidadId === unit.id),
    );
    if (missing.length)
      throw new ApiError(
        400,
        "Falta guardar la lectura de: " +
          missing.map((unit) => unit.numeroNombre).join(", "),
      );
    if (
      unidades.some(
        (unit) =>
          !Number.isFinite(unit.coeficienteExpensas) ||
          unit.coeficienteExpensas <= 0,
      )
    )
      throw new ApiError(
        400,
        "Completa un coeficiente de distribución positivo en todas las unidades residenciales",
      );
    const portions = gastos.map((expense) => ({
      expense,
      shares: distributeCommonExpense(expense.monto, unidades),
    }));
    const fechaVencimiento = new Date(Date.now() + dias * 86400000);
    for (const unit of pendientes) {
      const lectura = lecturas.find((reading) => reading.unidadId === unit.id)!;
      const conceptos = portions.map(({ expense, shares }) => ({
        categoria: expense.categoria,
        descripcion: expense.descripcion,
        montoEdificio: expense.monto,
        montoUnidad: shares.get(unit.id)!,
      }));
      const amountCommon = conceptos.length
        ? money(
            conceptos.reduce((sum, concept) => sum + concept.montoUnidad, 0),
          )
        : config.montoExpensaBase;
      const amounts = calculateExpense(lectura.consumoM3, {
        ...config,
        montoExpensaBase: amountCommon,
      });
      const expense = await tx.expensa.create({
        data: {
          unidadId: unit.id,
          mes,
          anio,
          lecturaAguaId: lectura.id,
          ...amounts,
          fechaVencimiento,
          desglose: {
            metodo: conceptos.length
              ? "GASTOS_MENSUALES_POR_COEFICIENTE"
              : "CUOTA_COMUN_FIJA",
            conceptos,
            coeficienteUnidad: unit.coeficienteExpensas,
            fuenteTarifa: config.fuenteTarifa,
            fechaAprobacion: config.fechaAprobacion.toISOString(),
          },
        },
      });
      await notifyUsers(
        tx,
        await residentUserIds(tx, unit.id),
        "expensa:" + expense.id,
        "Cálculo mensual disponible",
        "Unidad " +
          unit.numeroNombre +
          ": importe orientativo de Bs " +
          expense.montoTotal.toFixed(2) +
          " para " +
          mes +
          "/" +
          anio +
          ". Acude a administración para realizar el pago y conserva el comprobante en tu historial.",
        "/dashboard/propietario/finanzas",
        "EXPENSA",
      );
    }
    return { generadas: pendientes.length, omitidas: existentes.length };
  });
}

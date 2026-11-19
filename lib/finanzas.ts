export const DEFAULT_FINANCIAL_CONFIG = {
  tarifaAguaM3: 0,
  cargoFijoAgua: 0,
  montoExpensaBase: 0,
  tarifaConfirmada: false,
  fuenteTarifa: "",
  fechaAprobacion: null,
};

// Operar en centavos evita que los errores binarios salden o dejen pendiente una deuda.
export const toCents = (amount: number) =>
  Math.round((amount + Number.EPSILON) * 100);
export const money = (amount: number) => toCents(amount) / 100;

// La tarifa es interna y aprobada por administración; no sustituye la factura general del proveedor.
export function calculateExpense(
  consumoM3: number,
  config: {
    tarifaAguaM3: number;
    cargoFijoAgua: number;
    montoExpensaBase: number;
  },
) {
  const montoAgua = money(consumoM3 * config.tarifaAguaM3);
  const cargoFijoAgua = money(config.cargoFijoAgua);
  const montoMantenimiento = money(config.montoExpensaBase);
  return {
    montoAgua,
    cargoFijoAgua,
    montoMantenimiento,
    montoTotal: money(montoAgua + cargoFijoAgua + montoMantenimiento),
    tarifaAguaM3: config.tarifaAguaM3,
  };
}

export function distributeCommonExpense(
  total: number,
  units: { id: string; coeficienteExpensas: number }[],
) {
  if (
    !units.length ||
    units.some(
      (unit) =>
        !Number.isFinite(unit.coeficienteExpensas) ||
        unit.coeficienteExpensas <= 0,
    )
  )
    throw new Error(
      "El prorrateo requiere coeficientes positivos en todas las unidades",
    );
  const cents = toCents(total);
  const weight = units.reduce((sum, unit) => sum + unit.coeficienteExpensas, 0);
  const portions = units.map((unit) => {
    const exact = (cents * unit.coeficienteExpensas) / weight;
    return {
      id: unit.id,
      cents: Math.floor(exact),
      remainder: exact - Math.floor(exact),
    };
  });
  let remaining =
    cents - portions.reduce((sum, portion) => sum + portion.cents, 0);
  const order = [...portions].sort(
    (a, b) => b.remainder - a.remainder || a.id.localeCompare(b.id),
  );
  for (const portion of order) {
    if (remaining-- <= 0) break;
    portion.cents++;
  }
  return new Map(portions.map((portion) => [portion.id, portion.cents / 100]));
}

export function expenseBalance(
  expense: {
    montoTotal: number;
    fechaVencimiento: Date | string;
    pagos: { monto: number; validado: boolean }[];
  },
  now = new Date(),
) {
  const paid = expense.pagos
    .filter((p) => p.validado)
    .reduce((sum, p) => sum + toCents(p.monto), 0);
  const reported = expense.pagos
    .filter((p) => !p.validado)
    .reduce((sum, p) => sum + toCents(p.monto), 0);
  const remaining = Math.max(0, toCents(expense.montoTotal) - paid);
  const estado =
    remaining === 0
      ? "PAGADA"
      : new Date(expense.fechaVencimiento) < now
        ? "VENCIDA"
        : "PENDIENTE";
  return {
    estado,
    montoPagado: paid / 100,
    saldoPendiente: remaining / 100,
    montoReportadoPendiente: reported / 100,
  } as const;
}

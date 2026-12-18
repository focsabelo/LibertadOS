import {
  isRealTransaction,
  previousMonth,
  toMonthKey,
  transactionAmountForUsdAnalysis,
  transactionValueForUsdAnalysis,
  type FinancialMarginAnalysis,
  type MonthlyReviewAnalysis,
  type MonthlyReviewTransaction,
} from "../../lib/finance";
import {
  exactCurrencyFormatter,
  formatCurrencyAmount,
  percentFormatter,
} from "./formatting";

export type MonthlyReviewTrendPoint = {
  monthKey: string;
  label: string;
  income: number;
  outflows: number;
  result: number;
};

export type MonthlyReviewTrendModel = {
  hasData: boolean;
  points: MonthlyReviewTrendPoint[];
  previousMonthKey: string;
  comparison?: MonthlyReviewTrendComparison;
};

export type MonthlyReviewTrendComparison = {
  previousMonthKey: string;
  incomeChange: number;
  outflowsChange: number;
  resultChange: number;
  savingRateChange: number;
};

export type MonthlyExpenseException = {
  key: "big_purchases" | "impulse_purchases";
  label: string;
  count: number;
};

export type MonthlyReviewAlert = {
  key: "deficit" | "missing_income" | "debt_pressure";
  tone: "red" | "amber";
  message: string;
};

export type MonthlyReviewExpenseClassification = {
  essentialAmount: number;
  nonEssentialAmount: number;
  essentialPercent?: number;
  nonEssentialPercent?: number;
  totalOutflow: number;
  includesDebt: boolean;
};

export type MonthlyReviewOperationalFact = {
  key:
    | "debt_payments"
    | "debt_added"
    | "debt_pressure"
    | "review_result"
    | "salary_reference_margin";
  label: string;
  value: string;
  detail?: string;
};

export type MonthlyExpensesSummary = {
  amount: number;
  notesAmount: number;
  pendingFixedAmount: number;
  debtPaymentsAmount: number;
  detail?: string;
};

export type AvailableMarginUsage = {
  investmentDetail?: string;
  remainingItem?: {
    label: string;
    value: string;
    detail: string;
  };
};

type MonthlyTotals = {
  income: number;
  outflows: number;
};

const monthLabels = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Oct",
  "Nov",
  "Dic",
];

const fullMonthLabels = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

function roundToTwo(value: number) {
  return Math.round(value * 100) / 100;
}

function savingRate(totals: MonthlyTotals) {
  return totals.income > 0
    ? ((totals.income - totals.outflows) / totals.income) * 100
    : 0;
}

function monthLabel(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);

  return `${monthLabels[month - 1] ?? monthKey} ${String(year).slice(-2)}`;
}

export function monthlyReviewMonthLabel(monthKey: string) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(monthKey);

  if (!match) {
    return monthKey;
  }

  const month = Number(match[2]);

  return `${fullMonthLabels[month - 1]} ${match[1]}`;
}

export function buildMonthlyReviewTrendModel({
  transactions,
  currentMonthKey,
  currentReview,
}: {
  transactions: MonthlyReviewTransaction[];
  currentMonthKey: string;
  currentReview?: Pick<MonthlyReviewAnalysis, "monthlyIncome" | "monthlyExpenses" | "debtAdded" | "priorDebtPayments">;
}): MonthlyReviewTrendModel {
  const totalsByMonth = new Map<string, MonthlyTotals>();

  for (const transaction of transactions) {
    if (!isRealTransaction(transaction)) {
      continue;
    }

    const monthKey = toMonthKey(transaction.date);

    if (!monthKey || !["ingreso", "gasto", "deuda"].includes(transaction.type)) {
      continue;
    }

    const totals = totalsByMonth.get(monthKey) ?? { income: 0, outflows: 0 };

    if (transaction.type === "ingreso") {
      totals.income += transactionAmountForUsdAnalysis(transaction);
    }

    if (transaction.type === "gasto") {
      totals.outflows += transactionAmountForUsdAnalysis(transaction);
    }

    if (transaction.type === "deuda") {
      totals.outflows += transactionValueForUsdAnalysis(
        transaction,
        transaction.debt?.monthlyMarginImpact ?? 0,
      );
    }

    totalsByMonth.set(monthKey, totals);
  }

  const previousMonthKey = /^\d{4}-(0[1-9]|1[0-2])$/.test(currentMonthKey)
    ? previousMonth(currentMonthKey)
    : "";
  const confirmedCurrent = totalsByMonth.get(currentMonthKey);
  const confirmedPrevious = totalsByMonth.get(previousMonthKey);
  const comparison =
    confirmedCurrent && confirmedPrevious
      ? {
          previousMonthKey,
          incomeChange: roundToTwo(
            confirmedCurrent.income - confirmedPrevious.income,
          ),
          outflowsChange: roundToTwo(
            confirmedCurrent.outflows - confirmedPrevious.outflows,
          ),
          resultChange: roundToTwo(
            confirmedCurrent.income -
              confirmedCurrent.outflows -
              (confirmedPrevious.income - confirmedPrevious.outflows),
          ),
          savingRateChange: roundToTwo(
            savingRate(confirmedCurrent) - savingRate(confirmedPrevious),
          ),
        }
      : undefined;

  if (currentReview && /^\d{4}-(0[1-9]|1[0-2])$/.test(currentMonthKey)) {
    totalsByMonth.set(currentMonthKey, {
      income: currentReview.monthlyIncome,
      outflows: currentReview.monthlyExpenses + currentReview.debtAdded + (currentReview.priorDebtPayments ?? 0),
    });
  }

  const points = Array.from(totalsByMonth.entries())
    .sort(([left], [right]) => left.localeCompare(right))
    .slice(-6)
    .map(([monthKey, totals]) => {
      const income = roundToTwo(totals.income);
      const outflows = roundToTwo(totals.outflows);

      return {
        monthKey,
        label: monthLabel(monthKey),
        income,
        outflows,
        result: roundToTwo(income - outflows),
      };
    });

  return {
    hasData: points.length > 0,
    points,
    previousMonthKey,
    comparison,
  };
}

function positiveWholeCount(value: number) {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

export function buildMonthlyExpenseExceptions(
  analysis: Pick<
    MonthlyReviewAnalysis,
    "hasConfirmedData" | "bigPurchaseCount" | "emotionalPurchaseCount"
  >,
): MonthlyExpenseException[] {
  if (!analysis.hasConfirmedData) {
    return [];
  }

  const exceptions: MonthlyExpenseException[] = [];
  const bigPurchaseCount = positiveWholeCount(analysis.bigPurchaseCount);
  const impulsePurchaseCount = positiveWholeCount(analysis.emotionalPurchaseCount);

  if (bigPurchaseCount > 0) {
    exceptions.push({
      key: "big_purchases",
      label: "Compras grandes",
      count: bigPurchaseCount,
    });
  }

  if (impulsePurchaseCount > 0) {
    exceptions.push({
      key: "impulse_purchases",
      label: "Compras con impulso",
      count: impulsePurchaseCount,
    });
  }

  return exceptions;
}

function nonNegativeFinite(value: number) {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function operatingMarginIncome(
  margin: Pick<
    FinancialMarginAnalysis,
    "marginIncomeSource" | "monthlyIncome" | "estimatedMonthlyIncome"
  >,
) {
  if (margin.marginIncomeSource === "confirmed") {
    return nonNegativeFinite(margin.monthlyIncome);
  }

  if (margin.marginIncomeSource === "estimated") {
    return nonNegativeFinite(margin.estimatedMonthlyIncome);
  }

  return 0;
}

export function buildMonthlyIncomeDetail({
  hasMonthFlowData,
  marginIncomeSource,
}: {
  hasMonthFlowData: boolean;
  marginIncomeSource: FinancialMarginAnalysis["marginIncomeSource"];
}): string | undefined {
  if (!hasMonthFlowData) {
    return undefined;
  }

  if (marginIncomeSource === "confirmed") {
    return "Confirmados en Notas";
  }

  if (marginIncomeSource === "estimated") {
    return "Sueldo base de Configuración";
  }

  return "Sin ingresos cargados";
}

export function buildMonthlyExpensesSummary({
  hasMonthFlowData,
  analysis,
  margin,
}: {
  hasMonthFlowData: boolean;
  analysis: Pick<
    MonthlyReviewAnalysis,
    "monthlyExpenses" | "fixedExpensesOutsideNotes"
  >;
  margin: Pick<
    FinancialMarginAnalysis,
    "debtMonthlyPayments" | "monthlyBurnRate"
  >;
}): MonthlyExpensesSummary {
  const totalExpenses = roundToTwo(nonNegativeFinite(analysis.monthlyExpenses));
  const pendingFixedAmount = roundToTwo(
    Math.min(totalExpenses, nonNegativeFinite(analysis.fixedExpensesOutsideNotes)),
  );
  const notesAmount = roundToTwo(Math.max(0, totalExpenses - pendingFixedAmount));
  const debtPaymentsAmount = roundToTwo(
    nonNegativeFinite(margin.debtMonthlyPayments),
  );
  const burnRate = roundToTwo(nonNegativeFinite(margin.monthlyBurnRate));
  const amount =
    burnRate > 0 ? burnRate : roundToTwo(totalExpenses + debtPaymentsAmount);

  if (!hasMonthFlowData) {
    return {
      amount: 0,
      notesAmount: 0,
      pendingFixedAmount: 0,
      debtPaymentsAmount: 0,
      detail: undefined,
    };
  }

  const activeParts: { label: string; singleLabel: string }[] = [];

  if (notesAmount > 0) {
    activeParts.push({
      label: `${exactCurrencyFormatter.format(notesAmount)} en Notas`,
      singleLabel: "Anotados en Notas",
    });
  }

  if (pendingFixedAmount > 0) {
    activeParts.push({
      label: `${exactCurrencyFormatter.format(pendingFixedAmount)} fijos sin anotar`,
      singleLabel: "Fijos activos sin anotar en Notas",
    });
  }

  if (debtPaymentsAmount > 0) {
    activeParts.push({
      label: `${exactCurrencyFormatter.format(debtPaymentsAmount)} cuotas`,
      singleLabel: "Cuotas mensuales de deuda",
    });
  }

  let detail = "Sin gastos ni fijos activos";

  if (activeParts.length === 1) {
    detail = activeParts[0].singleLabel;
  } else if (activeParts.length > 1) {
    detail = activeParts.map((part) => part.label).join(" + ");
  }

  return {
    amount,
    notesAmount,
    pendingFixedAmount,
    debtPaymentsAmount,
    detail,
  };
}

export function buildAvailableMonthlyDetail({
  hasMonthFlowData,
  availableMonthlyMargin,
}: {
  hasMonthFlowData: boolean;
  availableMonthlyMargin: number;
}): string | undefined {
  if (!hasMonthFlowData) {
    return undefined;
  }

  const available = Number.isFinite(availableMonthlyMargin)
    ? roundToTwo(availableMonthlyMargin)
    : 0;

  if (available < 0) {
    return "Faltante tras restar gastos del mes";
  }

  if (available === 0) {
    return "Ingresos iguales a los gastos del mes";
  }

  return "Ingresos menos gastos del mes (antes de invertir)";
}

export function buildAvailableMarginUsage({
  hasMonthFlowData,
  availableMonthlyMargin,
  investmentAmount,
}: {
  hasMonthFlowData: boolean;
  availableMonthlyMargin: number;
  investmentAmount: number;
}): AvailableMarginUsage {
  if (!hasMonthFlowData) {
    return {};
  }

  const available = Number.isFinite(availableMonthlyMargin)
    ? roundToTwo(availableMonthlyMargin)
    : 0;
  const invested = roundToTwo(nonNegativeFinite(investmentAmount));
  const investmentDetail =
    invested > 0
      ? "Pasa a tu patrimonio (no se resta como gasto)"
      : "Sin inversiones confirmadas este mes";

  if (invested <= 0) {
    if (available > 0) {
      return {
        investmentDetail,
        remainingItem: {
          label: "Libre para invertir o ahorrar",
          value: exactCurrencyFormatter.format(available),
          detail: "Todo tu disponible del mes sigue sin asignar",
        },
      };
    }

    return { investmentDetail };
  }

  if (available <= 0) {
    return {
      investmentDetail,
      remainingItem: {
        label: "Origen de la inversión",
        value: "Ahorro previo",
        detail: "El mes no dejó disponible positivo",
      },
    };
  }

  const remaining = roundToTwo(available - invested);

  if (remaining > 0) {
    return {
      investmentDetail,
      remainingItem: {
        label: "Resto sin invertir",
        value: exactCurrencyFormatter.format(remaining),
        detail: "Lo que aún queda libre del disponible del mes",
      },
    };
  }

  if (remaining === 0) {
    return {
      investmentDetail,
      remainingItem: {
        label: "Resto sin invertir",
        value: exactCurrencyFormatter.format(0),
        detail: "Disponible del mes totalmente invertido",
      },
    };
  }

  return {
    investmentDetail,
    remainingItem: {
      label: "Invertido sobre el disponible",
      value: exactCurrencyFormatter.format(Math.abs(remaining)),
      detail: "Cubierto con ahorro previo (superó el disponible del mes)",
    },
  };
}

export function buildProjectedMarginDetail({
  hasMonthFlowData,
  availableMonthlyMargin,
  investmentAmount,
}: {
  hasMonthFlowData: boolean;
  availableMonthlyMargin: number;
  investmentAmount: number;
}): string | undefined {
  if (!hasMonthFlowData) {
    return undefined;
  }

  const projected = Number.isFinite(availableMonthlyMargin)
    ? roundToTwo(availableMonthlyMargin)
    : 0;
  const invested = roundToTwo(nonNegativeFinite(investmentAmount));

  if (invested <= 0) {
    return "Antes de invertir";
  }

  if (projected <= 0) {
    return "Antes de invertir · Inversión fuera del margen del mes";
  }

  const remaining = roundToTwo(projected - invested);

  if (remaining > 0) {
    return `Antes de invertir · Resto sin invertir: ${exactCurrencyFormatter.format(remaining)}`;
  }

  if (remaining === 0) {
    return "Antes de invertir · Margen totalmente invertido";
  }

  return `Antes de invertir · ${exactCurrencyFormatter.format(Math.abs(remaining))} invertidos sobre el margen`;
}

export function buildMonthlyReviewAlerts(
  margin: Pick<
    FinancialMarginAnalysis,
    | "marginIncomeSource"
    | "monthlyIncome"
    | "estimatedMonthlyIncome"
    | "monthlyBurnRate"
    | "availableMonthlyMargin"
    | "debtPressurePercent"
  >,
): MonthlyReviewAlert[] {
  const operatingIncome = operatingMarginIncome(margin);
  const burnRate = roundToTwo(nonNegativeFinite(margin.monthlyBurnRate));
  const availableMargin = Number.isFinite(margin.availableMonthlyMargin)
    ? roundToTwo(margin.availableMonthlyMargin)
    : 0;
  const debtPressure = Number.isFinite(margin.debtPressurePercent)
    ? margin.debtPressurePercent
    : 0;
  const alerts: MonthlyReviewAlert[] = [];

  if (operatingIncome <= 0) {
    if (burnRate > 0) {
      alerts.push({
        key: "missing_income",
        tone: "amber",
        message: `Hay ${formatCurrencyAmount("USD", burnRate, 2)} en gastos del mes, pero falta cargar ingresos del mes o un sueldo base.`,
      });
    }

    return alerts;
  }

  if (availableMargin < 0) {
    alerts.push({
      key: "deficit",
      tone: "red",
      message: `Los gastos del mes superan el ingreso en ${formatCurrencyAmount("USD", Math.abs(availableMargin), 2)} antes de invertir.`,
    });
  }

  if (debtPressure >= 20) {
    alerts.push({
      key: "debt_pressure",
      tone: debtPressure >= 35 ? "red" : "amber",
      message: `Las cuotas de deuda absorben el ${percentFormatter.format(debtPressure)}% del ingreso mensual.`,
    });
  }

  return alerts;
}

export function buildMonthlyExpenseClassification(
  margin: Pick<
    FinancialMarginAnalysis,
    | "essentialExpenses"
    | "nonEssentialExpenses"
    | "monthlyBurnRate"
    | "debtMonthlyPayments"
  >,
): MonthlyReviewExpenseClassification {
  const essentialAmount = roundToTwo(nonNegativeFinite(margin.essentialExpenses));
  const nonEssentialAmount = roundToTwo(
    nonNegativeFinite(margin.nonEssentialExpenses),
  );
  const totalOutflow = roundToTwo(nonNegativeFinite(margin.monthlyBurnRate));

  return {
    essentialAmount,
    nonEssentialAmount,
    essentialPercent:
      totalOutflow > 0
        ? roundToTwo((essentialAmount / totalOutflow) * 100)
        : undefined,
    nonEssentialPercent:
      totalOutflow > 0
        ? roundToTwo((nonEssentialAmount / totalOutflow) * 100)
        : undefined,
    totalOutflow,
    includesDebt: nonNegativeFinite(margin.debtMonthlyPayments) > 0,
  };
}

export function buildMonthlyReviewOperationalFacts({
  analysis,
  margin,
}: {
  analysis: Pick<MonthlyReviewAnalysis, "debtAdded" | "savingsAmount">;
  margin: Pick<
    FinancialMarginAnalysis,
    | "debtMonthlyPayments"
    | "debtPressurePercent"
    | "marginIncomeSource"
    | "monthlyIncome"
    | "estimatedMonthlyIncome"
    | "estimatedAvailableMonthlyMargin"
    | "availableMonthlyMargin"
  >;
}): MonthlyReviewOperationalFact[] {
  const facts: MonthlyReviewOperationalFact[] = [];
  const debtPayments = roundToTwo(nonNegativeFinite(margin.debtMonthlyPayments));
  const debtAdded = roundToTwo(nonNegativeFinite(analysis.debtAdded));
  const priorDebtDiff = roundToTwo(debtPayments - debtAdded);
  const operatingIncome = operatingMarginIncome(margin);
  const savingsAmount = Number.isFinite(analysis.savingsAmount)
    ? roundToTwo(analysis.savingsAmount)
    : 0;
  const availableMargin = Number.isFinite(margin.availableMonthlyMargin)
    ? roundToTwo(margin.availableMonthlyMargin)
    : 0;
  const resultDiffers = Math.abs(savingsAmount - availableMargin) >= 0.01;

  if (debtPayments > 0) {
    facts.push({
      key: "debt_payments",
      label: "Cuotas de deuda",
      value: formatCurrencyAmount("USD", debtPayments, 2),
      detail:
        debtAdded === 0
          ? "De meses anteriores"
          : Math.abs(priorDebtDiff) < 0.01
            ? "Agregada este mes"
            : undefined,
    });
  }

  if (debtAdded > 0 && Math.abs(priorDebtDiff) >= 0.01) {
    facts.push({
      key: "debt_added",
      label: "Deuda agregada",
      value: formatCurrencyAmount("USD", debtAdded, 2),
      detail: "Solo este mes",
    });
  }

  if (
    debtPayments > 0 &&
    operatingIncome > 0 &&
    Number.isFinite(margin.debtPressurePercent)
  ) {
    facts.push({
      key: "debt_pressure",
      label: "Presión de deuda",
      value: `${percentFormatter.format(margin.debtPressurePercent)}%`,
      detail: "Del ingreso mensual",
    });
  }

  if (resultDiffers) {
    facts.push({
      key: "review_result",
      label: "Resultado del mes",
      value: formatCurrencyAmount("USD", savingsAmount, 2),
      detail:
        priorDebtDiff >= 0.01
          ? "Sin cuotas de meses anteriores"
          : "Según movimientos del mes",
    });
  }

  if (
    margin.marginIncomeSource === "confirmed" &&
    nonNegativeFinite(margin.estimatedMonthlyIncome) > 0 &&
    Number.isFinite(margin.estimatedAvailableMonthlyMargin)
  ) {
    facts.push({
      key: "salary_reference_margin",
      label: "Disponible con sueldo base",
      value: formatCurrencyAmount("USD", margin.estimatedAvailableMonthlyMargin, 2),
      detail: "Referencia con Config.",
    });
  }

  return facts;
}

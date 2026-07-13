import {
  isRealTransaction,
  previousMonth,
  toMonthKey,
  transactionAmountForUsdAnalysis,
  transactionValueForUsdAnalysis,
  type MonthlyReviewTransaction,
} from "../../lib/finance";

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

function normalizePositive(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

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
  confirmedMonthlyIncome = 0,
}: {
  transactions: MonthlyReviewTransaction[];
  currentMonthKey: string;
  confirmedMonthlyIncome?: number;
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

  const baseIncome = normalizePositive(confirmedMonthlyIncome);

  if (/^\d{4}-\d{2}$/.test(currentMonthKey) && baseIncome > 0) {
    const current = totalsByMonth.get(currentMonthKey) ?? {
      income: 0,
      outflows: 0,
    };
    current.income += baseIncome;
    totalsByMonth.set(currentMonthKey, current);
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

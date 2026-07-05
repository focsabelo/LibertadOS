import {
  isRealTransaction,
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

function normalizePositive(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function roundToTwo(value: number) {
  return Math.round(value * 100) / 100;
}

function monthLabel(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);

  return `${monthLabels[month - 1] ?? monthKey} ${String(year).slice(-2)}`;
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
  };
}

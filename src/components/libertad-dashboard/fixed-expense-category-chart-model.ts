import type {
  FixedMonthlyExpenseCategory,
  FixedMonthlyExpenseDraft,
} from "@/lib/fixed-monthly-expenses";

export type FixedExpenseCategoryChartPoint = {
  category: FixedMonthlyExpenseCategory;
  label: string;
  amountUsd: number;
  sharePercent: number;
};

export type FixedExpenseCategoryChartModel = {
  hasData: boolean;
  totalUsd: number;
  unconvertedCount: number;
  points: FixedExpenseCategoryChartPoint[];
};

const categoryLabels: Record<FixedMonthlyExpenseCategory, string> = {
  vivienda: "Vivienda",
  transporte: "Transporte",
  comida: "Comida",
  servicios: "Servicios",
  suscripciones: "Suscripciones",
  salud: "Salud",
  educacion: "Educacion",
  impuestos: "Impuestos",
  seguros: "Seguros",
  otros: "Otros",
};

function normalizePositiveAmount(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function roundToTwo(value: number) {
  return Math.round(value * 100) / 100;
}

export function buildFixedExpenseCategoryChartModel(
  expenses: Pick<
    FixedMonthlyExpenseDraft,
    "active" | "category" | "currency" | "monthlyAmount"
  >[],
  options: { uyuPerUsdRate?: number } = {},
): FixedExpenseCategoryChartModel {
  const totals = new Map<FixedMonthlyExpenseCategory, number>();
  const uyuPerUsdRate = normalizePositiveAmount(options.uyuPerUsdRate ?? 0);
  let unconvertedCount = 0;

  for (const expense of expenses) {
    const amount = normalizePositiveAmount(expense.monthlyAmount);

    if (!expense.active || amount <= 0) {
      continue;
    }

    const currency = expense.currency.trim().toUpperCase();
    const amountUsd =
      currency === "USD"
        ? amount
        : currency === "UYU" && uyuPerUsdRate > 0
          ? amount / uyuPerUsdRate
          : undefined;

    if (amountUsd === undefined) {
      unconvertedCount += 1;
      continue;
    }

    totals.set(expense.category, (totals.get(expense.category) ?? 0) + amountUsd);
  }

  const totalUsd = roundToTwo(
    Array.from(totals.values()).reduce((total, amount) => total + amount, 0),
  );
  const points = Array.from(totals.entries())
    .map(([category, amountUsd]) => ({
      category,
      label: categoryLabels[category],
      amountUsd: roundToTwo(amountUsd),
      sharePercent: totalUsd > 0 ? (amountUsd / totalUsd) * 100 : 0,
    }))
    .sort((left, right) => right.amountUsd - left.amountUsd);

  return {
    hasData: totalUsd > 0,
    totalUsd,
    unconvertedCount,
    points,
  };
}

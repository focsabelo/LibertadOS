import type { ConfirmedTransactionsSummary } from "@/lib/finance";

export type CriticalExpenseDonutPoint = {
  kind: "vivienda" | "transporte" | "comida" | "resto";
  label: string;
  amount: number;
  sharePercent: number;
};

export type CriticalExpenseDonutModel = {
  hasData: boolean;
  totalAmount: number;
  points: CriticalExpenseDonutPoint[];
};

function normalizedAmount(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

export function buildCriticalExpenseDonutModel(
  summary: Pick<
    ConfirmedTransactionsSummary,
    "monthlyConfirmedExpenses" | "coreMonthlyExpenses"
  >,
): CriticalExpenseDonutModel {
  const corePoints = [
    {
      kind: "vivienda" as const,
      label: "Vivienda",
      amount: normalizedAmount(summary.coreMonthlyExpenses.vivienda),
    },
    {
      kind: "transporte" as const,
      label: "Transporte",
      amount: normalizedAmount(summary.coreMonthlyExpenses.transporte),
    },
    {
      kind: "comida" as const,
      label: "Comida",
      amount: normalizedAmount(summary.coreMonthlyExpenses.comida),
    },
  ];
  const coreTotal = corePoints.reduce(
    (total, point) => total + point.amount,
    0,
  );
  const totalAmount = Math.max(
    normalizedAmount(summary.monthlyConfirmedExpenses),
    coreTotal,
  );
  const points = [
    ...corePoints,
    {
      kind: "resto" as const,
      label: "Resto",
      amount: Math.max(0, totalAmount - coreTotal),
    },
  ].map((point) => ({
    ...point,
    sharePercent: totalAmount > 0 ? (point.amount / totalAmount) * 100 : 0,
  }));

  return {
    hasData: totalAmount > 0,
    totalAmount,
    points,
  };
}

import type { MonthlyReviewAnalysis } from "@/lib/finance";

export type MonthlyReviewWaterfallPoint = {
  key: "income" | "expenses" | "debt" | "result";
  label: string;
  kind: "income" | "expense" | "debt" | "result_positive" | "result_negative";
  amount: number;
  range: [number, number];
};

export type MonthlyReviewWaterfallModel = {
  hasData: boolean;
  investmentAmount: number;
  points: MonthlyReviewWaterfallPoint[];
};

function normalizedPositive(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function normalizedSigned(value: number) {
  return Number.isFinite(value) ? value : 0;
}

function orderedRange(first: number, second: number): [number, number] {
  return [Math.min(first, second), Math.max(first, second)];
}

export function buildMonthlyReviewWaterfallModel(
  analysis: MonthlyReviewAnalysis,
): MonthlyReviewWaterfallModel {
  const income = normalizedPositive(analysis.monthlyIncome);
  const expenses = normalizedPositive(analysis.monthlyExpenses);
  const debt = normalizedPositive(analysis.debtAdded) + normalizedPositive(analysis.priorDebtPayments ?? 0);
  const result = normalizedSigned(analysis.savingsAmount);
  const investmentAmount = normalizedPositive(analysis.investmentAmount);
  const hasData =
    income > 0 || expenses > 0 || debt > 0 || result !== 0 || investmentAmount > 0;

  if (!hasData) {
    return {
      hasData: false,
      investmentAmount,
      points: [],
    };
  }

  const afterExpenses = income - expenses;
  const afterDebt = afterExpenses - debt;

  return {
    hasData: true,
    investmentAmount,
    points: [
      {
        key: "income",
        label: "Ingreso",
        kind: "income",
        amount: income,
        range: [0, income],
      },
      {
        key: "expenses",
        label: "Gastos",
        kind: "expense",
        amount: -expenses,
        range: orderedRange(afterExpenses, income),
      },
      {
        key: "debt",
        label: "Deuda",
        kind: "debt",
        amount: -debt,
        range: orderedRange(afterDebt, afterExpenses),
      },
      {
        key: "result",
        label: "Resultado",
        kind: result >= 0 ? "result_positive" : "result_negative",
        amount: result,
        range: orderedRange(0, result),
      },
    ],
  };
}

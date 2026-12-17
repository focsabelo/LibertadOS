import {
  buildMonthlyReviewTrendModel,
  monthlyReviewMonthLabel,
} from "../src/components/libertad-dashboard/monthly-review-trend-model";
import type { MonthlyReviewTransaction } from "../src/lib/finance";
import { readFileSync } from "node:fs";

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

const trendSource = readFileSync(
  "src/components/libertad-dashboard/monthly-review-trend.tsx",
  "utf8",
);
const monthlyReviewPanelSource = readFileSync(
  "src/components/libertad-dashboard/monthly-review-panel.tsx",
  "utf8",
);
const savingsRateUiSources = [
  monthlyReviewPanelSource,
  trendSource,
  readFileSync(
    "src/components/libertad-dashboard/financial-health-panels.tsx",
    "utf8",
  ),
  readFileSync(
    "src/components/libertad-dashboard/weekly-roadmap-panel.tsx",
    "utf8",
  ),
  readFileSync("src/lib/finance/constants.ts", "utf8"),
  readFileSync("src/lib/finance/lifestyle-inflation.ts", "utf8"),
  readFileSync("src/lib/finance/monthly-review.ts", "utf8"),
];

assert(
  savingsRateUiSources.every(
    (source) => !source.toLocaleLowerCase().includes("tasa de ahorro"),
  ),
  "the savings-rate metric should not appear in user-facing UI or guidance",
);

assert(
  !trendSource.includes("LineChart") &&
    trendSource.includes("Entró") &&
    trendSource.includes("Salió") &&
    trendSource.includes("Sobró") &&
    trendSource.includes("Faltó"),
  "monthly trend should use plain-language monthly rows instead of three lines",
);
assert(
  trendSource.includes("Contra el mes anterior") &&
    trendSource.includes("Ingresos") &&
    trendSource.includes("Gastos") &&
    trendSource.includes("Resultado") &&
    trendSource.includes("Falta un mes comparable"),
  "monthly trend should keep a compact comparison against the previous month",
);
assert(
  monthlyReviewPanelSource.includes('import { useState } from "react"') &&
    monthlyReviewPanelSource.includes("Resultado del mes") &&
    monthlyReviewPanelSource.includes("Ingresos del mes") &&
    monthlyReviewPanelSource.includes("Gastos del mes") &&
    monthlyReviewPanelSource.includes("Inversion realizada") &&
    monthlyReviewPanelSource.includes("Deuda agregada") &&
    monthlyReviewPanelSource.includes("Compras grandes") &&
    monthlyReviewPanelSource.includes("Compras con impulso"),
  "monthly review should preserve primary and operational figures in a compact hierarchy",
);
assert(
  monthlyReviewPanelSource.includes("historyOpen") &&
    monthlyReviewPanelSource.includes("monthly-review-history-") &&
    monthlyReviewPanelSource.includes("aria-expanded={historyOpen}") &&
    monthlyReviewPanelSource.includes("aria-controls={historyId}") &&
    monthlyReviewPanelSource.includes("Ver evolucion y comparacion") &&
    monthlyReviewPanelSource.includes("MonthlyReviewTrend") &&
    monthlyReviewPanelSource.includes("MonthlyReviewComparison"),
  "monthly history and previous-month comparison should share one accessible disclosure",
);
assert(
  monthlyReviewPanelSource.includes("MonthlyReviewWaterfall") &&
    !monthlyReviewPanelSource.includes("Cierre operativo") &&
    !monthlyReviewPanelSource.includes("<FireRow"),
  "monthly flow should stay visible without the duplicated operational-close card",
);
assert(
  monthlyReviewMonthLabel("2026-07") === "julio 2026",
  "current and previous months should use a full Spanish month label",
);

const transactions: MonthlyReviewTransaction[] = [
  { type: "ingreso", amount: 1_800, currency: "USD", date: "2026-06-10", intent: "real" },
  { type: "gasto", amount: 1_000, currency: "USD", date: "2026-06-18", intent: "real" },
  { type: "gasto", amount: 500, currency: "USD", date: "2026-06-20", intent: "real", ignored: true },
  { type: "ingreso", amount: 300, currency: "USD", date: "2026-07-03", intent: "real" },
  { type: "gasto", amount: 800, currency: "USD", date: "2026-07-12", intent: "real" },
  {
    type: "deuda",
    amount: 2_000,
    currency: "USD",
    date: "2026-07-15",
    intent: "real",
    debt: { monthlyMarginImpact: 100 },
  },
  { type: "gasto", amount: 900, currency: "USD", date: "fecha-invalida", intent: "real" },
];

const model = buildMonthlyReviewTrendModel({
  transactions,
  currentMonthKey: "2026-07",
  currentReview: { monthlyIncome: 2300, monthlyExpenses: 800, debtAdded: 100 },
});

assert(model.hasData, "confirmed monthly movements should enable the trend");
assert(
  model.points.map((point) => point.monthKey).join(",") === "2026-06,2026-07",
  "months should be ordered chronologically and invalid dates ignored",
);
assert(
  JSON.stringify(model.points.map(({ income, outflows, result }) => ({ income, outflows, result }))) ===
    JSON.stringify([
      { income: 1_800, outflows: 1_000, result: 800 },
      { income: 2_300, outflows: 900, result: 1_400 },
    ]),
  "the current salary, real movements, and debt pressure should reconcile by month",
);
assert(
  JSON.stringify(model.comparison) ===
    JSON.stringify({
      previousMonthKey: "2026-06",
      incomeChange: -1_500,
      outflowsChange: -100,
      resultChange: -1_400,
      savingRateChange: -244.44,
    }),
  "comparison should use confirmed movements from both calendar months",
);

const limited = buildMonthlyReviewTrendModel({
  transactions: Array.from({ length: 7 }, (_, index) => ({
    type: "ingreso",
    amount: 100 + index,
    currency: "USD",
    date: `2026-${String(index + 1).padStart(2, "0")}-01`,
    intent: "real",
  })),
  currentMonthKey: "2026-07",
});

const withFixed = buildMonthlyReviewTrendModel({
  transactions,
  currentMonthKey: "2026-07",
  currentReview: { monthlyIncome: 2300, monthlyExpenses: 892, debtAdded: 100 },
});
assert(
  withFixed.points[0]?.outflows === 1000 && withFixed.points[1]?.outflows === 992 &&
    withFixed.comparison?.outflowsChange === model.comparison?.outflowsChange,
  "the chart adds current fixed costs without treating them as confirmed historical transactions",
);

assert(
  limited.points.length === 6 && limited.points[0]?.monthKey === "2026-02",
  "the chart should retain only the six latest months with data",
);

const empty = buildMonthlyReviewTrendModel({
  transactions: [],
  currentMonthKey: "2026-07",
});

assert(
  empty.hasData === false &&
    empty.points.length === 0 &&
    empty.comparison === undefined,
  "no confirmed monthly data should produce an explicit empty state",
);

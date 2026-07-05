import { buildMonthlyReviewTrendModel } from "../src/components/libertad-dashboard/monthly-review-trend-model";
import type { MonthlyReviewTransaction } from "../src/lib/finance";

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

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
  confirmedMonthlyIncome: 2_000,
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

assert(
  limited.points.length === 6 && limited.points[0]?.monthKey === "2026-02",
  "the chart should retain only the six latest months with data",
);

const empty = buildMonthlyReviewTrendModel({
  transactions: [],
  currentMonthKey: "2026-07",
});

assert(
  empty.hasData === false && empty.points.length === 0,
  "no confirmed monthly data should produce an explicit empty state",
);

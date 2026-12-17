import { buildMonthlyReviewWaterfallModel } from "../src/components/libertad-dashboard/monthly-review-waterfall-model";
import type { MonthlyReviewAnalysis } from "../src/lib/finance";

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

function monthlyReview(
  overrides: Partial<MonthlyReviewAnalysis> = {},
): MonthlyReviewAnalysis {
  return {
    monthKey: "2026-07",
    hasConfirmedData: true,
    status: "correcto",
    monthlyIncome: 2_000,
    monthlyExpenses: 1_100,
    fixedExpensesOutsideNotes: 0,
    investmentAmount: 300,
    savingsAmount: 700,
    debtAdded: 200,
    bigPurchaseCount: 0,
    emotionalPurchaseCount: 0,
    savingRate: 35,
    primaryAction: "",
    signals: [],
    nextMonthFocus: "",
    ...overrides,
  };
}

const model = buildMonthlyReviewWaterfallModel(monthlyReview());

assert(model.hasData, "confirmed monthly data should enable the waterfall");
assert(
  JSON.stringify(model.points.map((point) => point.range)) ===
    JSON.stringify([
      [0, 2_000],
      [900, 2_000],
      [700, 900],
      [0, 700],
    ]),
  "the waterfall should bridge income through expenses and debt to the result",
);
assert(
  model.points.map((point) => point.amount).join(",") ===
    "2000,-1100,-200,700",
  "the waterfall should expose signed values for exact labels and tooltips",
);
assert(
  model.investmentAmount === 300 && model.points.length === 4,
  "investment should remain informational instead of being deducted from the result",
);

const negative = buildMonthlyReviewWaterfallModel(
  monthlyReview({
    monthlyIncome: 1_000,
    monthlyExpenses: 1_200,
    debtAdded: 100,
    savingsAmount: -300,
  }),
);

assert(
  JSON.stringify(negative.points[3]?.range) === JSON.stringify([-300, 0]) &&
    negative.points[3]?.kind === "result_negative",
  "a negative monthly result should extend below zero and use the alert state",
);

const invalid = buildMonthlyReviewWaterfallModel(
  monthlyReview({
    monthlyIncome: Number.NaN,
    monthlyExpenses: -100,
    debtAdded: Number.POSITIVE_INFINITY,
    savingsAmount: Number.NaN,
    investmentAmount: -50,
  }),
);

assert(
  invalid.hasData === false && invalid.investmentAmount === 0,
  "invalid presentation values should normalize to an empty state",
);

const empty = buildMonthlyReviewWaterfallModel(
  monthlyReview({
    hasConfirmedData: false,
    monthlyIncome: 0,
    monthlyExpenses: 0,
    debtAdded: 0,
    savingsAmount: 0,
    investmentAmount: 0,
  }),
);

assert(
  empty.hasData === false && empty.points.length === 0,
  "a month without financial values should produce the empty state",
);

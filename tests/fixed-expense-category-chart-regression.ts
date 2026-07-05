import { buildFixedExpenseCategoryChartModel } from "../src/components/libertad-dashboard/fixed-expense-category-chart-model";

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

const model = buildFixedExpenseCategoryChartModel(
  [
    { active: true, category: "vivienda", currency: "UYU", monthlyAmount: 40_000 },
    { active: true, category: "vivienda", currency: "USD", monthlyAmount: 500 },
    { active: true, category: "comida", currency: "USD", monthlyAmount: 300 },
    { active: false, category: "transporte", currency: "USD", monthlyAmount: 900 },
  ],
  { uyuPerUsdRate: 40 },
);

assert(model.hasData, "active convertible expenses should enable the chart");
assert(model.totalUsd === 1_800, "the model should total converted active expenses");
assert(
  model.points.map((point) => `${point.category}:${point.amountUsd}`).join(",") ===
    "vivienda:1500,comida:300",
  "categories should be grouped and ordered from highest to lowest",
);
assert(model.unconvertedCount === 0, "fully convertible data should not show a warning");

const missingRates = buildFixedExpenseCategoryChartModel([
  { active: true, category: "servicios", currency: "UYU", monthlyAmount: 2_000 },
  { active: true, category: "salud", currency: "EUR", monthlyAmount: 100 },
  { active: true, category: "otros", currency: "USD", monthlyAmount: Number.NaN },
]);

assert(
  missingRates.hasData === false && missingRates.totalUsd === 0,
  "unconvertible or invalid amounts must not be presented as USD",
);
assert(
  missingRates.unconvertedCount === 2,
  "positive active expenses without a supported conversion should be counted",
);

const empty = buildFixedExpenseCategoryChartModel([]);

assert(
  empty.hasData === false && empty.points.length === 0 && empty.unconvertedCount === 0,
  "an empty expense list should produce an explicit empty state",
);

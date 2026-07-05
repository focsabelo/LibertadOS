import { buildCriticalExpenseDonutModel } from "../src/components/libertad-dashboard/critical-expense-donut-model";

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

const model = buildCriticalExpenseDonutModel({
  monthlyConfirmedExpenses: 1_000,
  coreMonthlyExpenses: {
    vivienda: 300,
    transporte: 200,
    comida: 100,
  },
});

assert(model.hasData, "confirmed monthly expenses should enable the donut");
assert(model.totalAmount === 1_000, "the donut should retain the monthly total");
assert(
  model.points.map((point) => point.amount).join(",") === "300,200,100,400",
  "the donut should keep critical categories and calculate the remaining spend",
);
assert(
  model.points.map((point) => point.sharePercent).join(",") === "30,20,10,40",
  "every donut point should expose its share of monthly spending",
);

const coreOnly = buildCriticalExpenseDonutModel({
  monthlyConfirmedExpenses: 600,
  coreMonthlyExpenses: {
    vivienda: 300,
    transporte: 200,
    comida: 100,
  },
});

assert(
  coreOnly.points[3]?.amount === 0,
  "the rest category should remain visible with zero when core spending is the total",
);

const inconsistent = buildCriticalExpenseDonutModel({
  monthlyConfirmedExpenses: 200,
  coreMonthlyExpenses: {
    vivienda: 300,
    transporte: 100,
    comida: Number.NaN,
  },
});

assert(
  inconsistent.totalAmount === 400 && inconsistent.points[3]?.amount === 0,
  "the presentation model should avoid negative remainder when core values exceed the supplied total",
);

const empty = buildCriticalExpenseDonutModel({
  monthlyConfirmedExpenses: 0,
  coreMonthlyExpenses: {
    vivienda: 0,
    transporte: 0,
    comida: 0,
  },
});

assert(
  empty.hasData === false && empty.totalAmount === 0,
  "an empty summary should produce an explicit empty state",
);

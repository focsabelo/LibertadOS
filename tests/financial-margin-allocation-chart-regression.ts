import { buildFinancialMarginAllocationModel } from "../src/components/libertad-dashboard/financial-margin-allocation-model";
import type { FinancialMarginAnalysis } from "../src/lib/finance";

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

function marginAnalysis(
  overrides: Partial<FinancialMarginAnalysis> = {},
): FinancialMarginAnalysis {
  return {
    monthKey: "2026-07",
    monthlyIncome: 0,
    estimatedMonthlyIncome: 0,
    marginIncomeSource: "none",
    availableMonthlyMarginTone: "green",
    fixedMonthlyExpenses: 0,
    variableMonthlyExpenses: 0,
    debtMonthlyPayments: 0,
    availableMonthlyMargin: 0,
    estimatedAvailableMonthlyMargin: 0,
    monthlyBurnRate: 0,
    savingRate: 0,
    debtPressurePercent: 0,
    essentialExpenses: 0,
    nonEssentialExpenses: 0,
    state: "estable",
    paycheckDependency: "baja",
    signals: [],
    recommendation: "",
    ...overrides,
  };
}

const positive = buildFinancialMarginAllocationModel(
  marginAnalysis({
    estimatedMonthlyIncome: 1_000,
    marginIncomeSource: "estimated",
    fixedMonthlyExpenses: 400,
    variableMonthlyExpenses: 200,
    debtMonthlyPayments: 100,
    monthlyBurnRate: 700,
    availableMonthlyMargin: 300,
  }),
);

assert(positive.state === "positive", "positive margin should use positive state");
assert(
  positive.operatingIncome === 1_000 && positive.incomeSource === "estimated",
  "estimated income should be the fallback operating income",
);
assert(
  positive.segments.reduce((total, segment) => total + segment.widthPercent, 0) ===
    100,
  "outflows and positive margin should fill the operating income scale",
);
assert(
  positive.segments.find((segment) => segment.kind === "debt")?.label ===
    "Cuotas de deuda" &&
    positive.segments.find((segment) => segment.kind === "margin")?.amount === 300 &&
    positive.segments.find((segment) => segment.kind === "margin")?.label ===
      "Disponible del mes",
  "positive margin should be represented as its own Disponible del mes segment alongside Cuotas de deuda",
);

const deficit = buildFinancialMarginAllocationModel(
  marginAnalysis({
    monthlyIncome: 1_000,
    estimatedMonthlyIncome: 2_000,
    marginIncomeSource: "confirmed",
    fixedMonthlyExpenses: 700,
    variableMonthlyExpenses: 300,
    debtMonthlyPayments: 200,
    monthlyBurnRate: 1_200,
    availableMonthlyMargin: -200,
  }),
);

assert(
  deficit.operatingIncome === 1_000 && deficit.incomeSource === "confirmed",
  "confirmed monthly income should take priority over estimated salary",
);
assert(deficit.state === "deficit", "overspending should use deficit state");
assert(
  Math.abs(deficit.incomeMarkerPercent - 83.33333333333334) < 0.001,
  "the income marker should show where income runs out",
);
assert(
  deficit.deficitAmount === 200 &&
    Math.abs(deficit.deficitWidthPercent - 16.666666666666664) < 0.001,
  "the model should expose the amount and width beyond income",
);

const withoutIncome = buildFinancialMarginAllocationModel(
  marginAnalysis({
    fixedMonthlyExpenses: 250,
    monthlyBurnRate: 250,
    availableMonthlyMargin: -250,
  }),
);

assert(
  withoutIncome.state === "no_income" &&
    withoutIncome.segments[0]?.percentOfIncome === undefined,
  "outflows without income should remain absolute and avoid fake percentages",
);
assert(
  withoutIncome.deficitAmount === 0,
  "outflows without an income base should not be labeled as a calculated deficit",
);

const empty = buildFinancialMarginAllocationModel(marginAnalysis());

assert(
  empty.state === "empty" && empty.segments.length === 0,
  "no income and no outflows should produce the empty state",
);

const invalid = buildFinancialMarginAllocationModel(
  marginAnalysis({
    monthlyIncome: Number.NaN,
    estimatedMonthlyIncome: -100,
    fixedMonthlyExpenses: Number.POSITIVE_INFINITY,
    variableMonthlyExpenses: -50,
  }),
);

assert(
  invalid.state === "empty" && invalid.scaleAmount === 0,
  "invalid or negative presentation values should normalize to zero",
);

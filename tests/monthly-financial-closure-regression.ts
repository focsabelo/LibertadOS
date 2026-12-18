import { readFileSync } from "node:fs";
import { analyzeMonthlyReview } from "../src/lib/finance";
import type { FixedMonthlyExpense } from "../src/lib/fixed-monthly-expenses";
import {
  buildMonthlyFinancialClosureDraft,
  compareMonthlyFinancialClosures,
  isMonthClosable,
  type MonthlyFinancialClosure,
} from "../src/lib/monthly-financial-closures";
import type {
  FreedomInputs,
  MonthlyReviewTransaction,
  OwnedBusiness,
  TargetPortfolioAsset,
  WealthAsset,
} from "../src/lib/finance";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
}

const closurePanelSource = readFileSync(
  "src/components/libertad-dashboard/monthly-financial-closure-panel.tsx",
  "utf8",
);
const dashboardSource = readFileSync(
  "src/components/libertad-dashboard.tsx",
  "utf8",
);
const reviewBlockStart = closurePanelSource.indexOf("{reviewOpen ? (");
const reviewBlockEnd = closurePanelSource.indexOf(
  '<details className="mt-4',
  reviewBlockStart,
);
const reviewBlock = closurePanelSource.slice(reviewBlockStart, reviewBlockEnd);

assert(
  closurePanelSource.includes("reviewOpen") &&
    closurePanelSource.includes("monthly-closure-review-") &&
    closurePanelSource.includes("aria-expanded={reviewOpen}") &&
    closurePanelSource.includes("aria-controls={reviewId}") &&
    closurePanelSource.includes("Revisar datos del cierre"),
  "draft closure fields should use one accessible disclosure",
);
assert(
  reviewBlockStart >= 0 &&
    reviewBlock.includes("Guardar borrador") &&
    reviewBlock.includes("Cerrar mes") &&
    reviewBlock.includes("Regenerar con datos actuales"),
  "draft actions should only render inside the opened review",
);
assert(
  closurePanelSource.includes("Ver comparacion y detalle") &&
    closurePanelSource.includes("Comparacion con") &&
    closurePanelSource.includes("Ver detalle congelado") === false &&
    closurePanelSource.includes("Reabrir cierre") &&
    closurePanelSource.includes('role="alert"'),
  "comparison, snapshots, reopen, and errors should keep their safe compact states",
);
assert(
  closurePanelSource.includes("hasMonthData") &&
    closurePanelSource.includes("manualEntryOpen") &&
    closurePanelSource.includes("Sin datos confirmados para este mes") &&
    closurePanelSource.includes("No hay movimientos ni un cierre guardado") &&
    closurePanelSource.includes("Crear cierre manual"),
  "a month without confirmed activity or a saved closure should show an empty state instead of zero metrics",
);
assert(
  dashboardSource.includes("selectedClosureHasConfirmedActivity") &&
    dashboardSource.includes("hasMonthData={") &&
    dashboardSource.includes("Boolean(selectedMonthlyClosure)"),
  "the closure panel should distinguish saved or confirmed month data from an automatically generated draft",
);

const financialInputs: FreedomInputs = {
  netWorth: 50_000,
  investedCapital: 20_000,
  estimatedMonthlyIncome: 2_000,
  desiredMonthlySpend: 1_000,
  monthlyContribution: 400,
  expectedAnnualReturn: 6,
};

const rent: FixedMonthlyExpense = {
  id: "rent",
  name: "Alquiler",
  category: "vivienda",
  active: true,
  monthlyAmount: 92,
  currency: "USD",
  note: "",
  createdAt: "2026-11-01T12:00:00Z",
  updatedAt: "2026-11-01T12:00:00Z",
};
const decemberExpenses: MonthlyReviewTransaction[] = [
  { type: "gasto", amount: 12, currency: "USD", date: "2026-12-12", category: "comida", intent: "real" },
];
const month = analyzeMonthlyReview({
  today: new Date(2026, 11, 15),
  transactions: decemberExpenses,
  confirmedMonthlyIncome: financialInputs.estimatedMonthlyIncome,
  fixedExpenses: [rent],
});
assertEqual(month.monthlyExpenses, 104, "the review includes confirmed spending and fixed commitments");
assertEqual(month.fixedExpensesOutsideNotes, 92, "unmatched recurring commitments remain visible");

const decemberClosure = buildMonthlyFinancialClosureDraft({
  monthKey: "2026-12",
  generatedAt: "2027-01-05T12:00:00Z",
  transactions: decemberExpenses,
  financialInputs,
  fixedExpenses: [
    rent,
    { ...rent, id: "new-fixed", category: "servicios", createdAt: "2027-01-01T12:00:00Z" },
    { ...rent, id: "updated-fixed", updatedAt: "2027-01-02T12:00:00Z" },
  ],
  wealthAssets: [],
  portfolioAssets: [],
  ownedBusinesses: [],
});
assertEqual(decemberClosure.summary.monthlyExpenses, month.monthlyExpenses, "review and closure agree for the same period");
assertEqual(decemberClosure.summary.monthlyResult, month.savingsAmount, "the close deducts the same expenses");
assertEqual(decemberClosure.summary.fixedExpensesOutsideNotes, 92, "the draft only uses monthly settings that existed by month end");

const withPriorDebt = buildMonthlyFinancialClosureDraft({
  monthKey: "2026-12", generatedAt: "2027-01-05T12:00:00Z",
  financialInputs, wealthAssets: [], portfolioAssets: [], ownedBusinesses: [],
  transactions: ["2026-09-01", "2026-11-01", "2027-01-01"].map((date) => ({
    date, type: "deuda", amount: 300, intent: "real",
    debt: { termMonths: 3, monthlyMarginImpact: 100 },
  })),
});
assertEqual(withPriorDebt.summary.priorDebtPayments, 100, "Only outstanding installments carry forward");
assertEqual(withPriorDebt.summary.monthlyResult, 1900, "Prior installments reduce the result once");

const paidMonth = analyzeMonthlyReview({
  today: new Date(2026, 11, 15),
  transactions: [
    ...decemberExpenses,
    {
      type: "gasto", amount: 3680, currency: "UYU", date: "2026-12-02",
      category: "vivienda", intent: "real", recurring: true,
      money: { amount: 3680, currency: "UYU", usdAmount: 92, conversionStatus: "exact" },
    },
  ],
  fixedExpenses: [{ ...rent, currency: "UYU", monthlyAmount: 3680 }],
  uyuPerUsdRate: 41,
});
assertEqual(paidMonth.monthlyExpenses, 104, "a matching recurring payment only counts once despite exchange rate changes");
assertEqual(paidMonth.fixedExpensesOutsideNotes, 0, "the recurring payment replaces the commitment");

const fixedOnlyMonth = analyzeMonthlyReview({
  today: new Date(2026, 11, 15),
  transactions: [],
  fixedExpenses: [rent, { ...rent, active: false }],
});
assertEqual(fixedOnlyMonth.hasConfirmedData, true, "an active fixed expense populates a review without notes");
assertEqual(fixedOnlyMonth.savingsAmount, -92, "inactive costs do not affect the result");

const transactions: MonthlyReviewTransaction[] = [
  {
    type: "ingreso",
    amount: 300,
    currency: "USD",
    date: "2026-06-04",
    intent: "real",
  },
  {
    type: "gasto",
    amount: 800,
    currency: "USD",
    date: "2026-06-12",
    intent: "real",
  },
  {
    type: "inversion",
    amount: 400,
    currency: "USD",
    date: "2026-06-18",
    intent: "real",
  },
  {
    type: "deuda",
    amount: 2_000,
    currency: "USD",
    date: "2026-06-20",
    intent: "real",
    debt: { principal: 2_000, monthlyMarginImpact: 100 },
  },
  {
    type: "gasto",
    amount: 999,
    currency: "USD",
    date: "2026-06-23",
    intent: "plan",
  },
  {
    type: "gasto",
    amount: 999,
    currency: "USD",
    date: "2026-07-01",
    intent: "real",
  },
];

const wealthAssets: WealthAsset[] = [
  {
    id: "home",
    name: "Vivienda",
    category: "vivienda",
    estimatedValue: 80_000,
    debtBalance: 20_000,
    countsAsInvestmentCapital: false,
  },
];

const portfolioAssets: TargetPortfolioAsset[] = [
  {
    assetClass: "etf_usa",
    label: "ETF USA",
    isCustom: false,
    targetPercent: 70,
    snapshotAmount: 12_000,
    movementAmount: 400,
    currentAmount: 12_400,
    currentSource: "snapshot_movimientos",
    currentPercent: 62,
    expectedAmount: 14_000,
    imbalanceAmount: -1_600,
    imbalancePercent: -8,
    status: "bajo_peso",
  },
];

const ownedBusinesses: OwnedBusiness[] = [
  {
    id: "business",
    name: "Agencia",
    status: "activo",
    monthlyRevenue: 3_000,
    monthlyCosts: 1_200,
    cashBalance: 5_000,
    capitalContributed: 2_000,
    ownerWithdrawals: 600,
    reinvestedAmount: 400,
    debtBalance: 1_000,
    estimatedValue: 15_000,
    valuationConfidence: "media",
    monthlyHours: 40,
    notes: "",
  },
];

const convertedDebt = buildMonthlyFinancialClosureDraft({
  monthKey: "2026-06", financialInputs, wealthAssets: [], ownedBusinesses: [], portfolioAssets: [],
  transactions: ["2026-06-01", "2026-07-01"].map((date) => ({
    type: "deuda", amount: 4000, date, currency: "UYU", intent: "real",
    usdConversion: { rate: 40, originalAmount: 4000, originalCurrency: "UYU", convertedAmount: 100, convertedCurrency: "USD", source: "test", date },
  })),
});
assert(convertedDebt.summary.debtBalance === 100, "El saldo excluye deuda posterior y convierte a USD");

const draft = buildMonthlyFinancialClosureDraft({
  monthKey: "2026-06",
  generatedAt: "2026-07-02T12:00:00.000Z",
  transactions,
  financialInputs,
  wealthAssets,
  portfolioAssets,
  ownedBusinesses,
});

assertEqual(draft.status, "draft", "a generated closure starts as draft");
assertEqual(draft.version, 1, "the first closure starts at version one");
assertEqual(draft.summary.baseMonthlyIncome, 0, "base income stays at zero when the month has confirmed Notes income");
assertEqual(draft.summary.extraIncome, 300, "Notes income only uses real monthly items");
assertEqual(draft.summary.monthlyIncome, 300, "income avoids double-counting configured salary with Notes income");
assertEqual(draft.summary.monthlyExpenses, 800, "expenses use the selected month");
assertEqual(draft.summary.investmentAmount, 400, "investments use confirmed items");
assertEqual(draft.summary.monthlyResult, -600, "result subtracts expenses and debt pressure");
assertEqual(decemberClosure.summary.baseMonthlyIncome, 2_000, "base income fills in when the month has no Notes income");
assertEqual(decemberClosure.summary.extraIncome, 0, "no extra income is recorded when there are no Notes inflows");
assertEqual(draft.summary.debtBalance, 23_000, "debt balance combines assets, businesses, and confirmed debt");
assertEqual(draft.summary.freedomNumber, 300_000, "freedom number keeps the product formula");
assertEqual(draft.summary.freedomProgressPercent, 6.67, "freedom uses invested capital");
assertEqual(draft.summary.netWorth, 50_000, "the closure keeps the net worth amount");
assert(!("netWorthProgressPercent" in draft.summary), "the summary only tracks freedom progress");
assertEqual(draft.wealthSnapshot.length, 1, "wealth detail is preserved");
assertEqual(draft.portfolioSnapshot[0]?.currentAmount, 12_400, "portfolio detail is preserved");
assertEqual(draft.businessesSnapshot[0]?.monthlyProfit, 1_800, "business result is frozen");
assertEqual(draft.sourceTransactionCutoff, "2026-07-02T12:00:00.000Z", "the cutoff is explicit");

assert(
  isMonthClosable("2026-06", new Date("2026-07-05T12:00:00-03:00")),
  "a finished month can be closed",
);
assert(
  !isMonthClosable("2026-07", new Date("2026-07-05T12:00:00-03:00")),
  "the current month cannot be closed",
);
assert(
  !isMonthClosable("invalid", new Date("2026-07-05T12:00:00-03:00")),
  "an invalid month cannot be closed",
);

const previous = {
  ...draft,
  id: "previous",
  monthKey: "2026-05",
  status: "closed",
  summary: {
    ...draft.summary,
    netWorth: 45_000,
    investedCapital: 18_000,
    monthlyExpenses: 900,
    monthlyResult: 1_100,
    debtBalance: 24_000,
  },
} satisfies MonthlyFinancialClosure;
const current = {
  ...draft,
  id: "current",
  status: "closed",
} satisfies MonthlyFinancialClosure;
const comparison = compareMonthlyFinancialClosures(current, previous);

assert(comparison, "two closures produce a comparison");
assertEqual(comparison.netWorth, 5_000, "comparison calculates net worth change");
assertEqual(comparison.investedCapital, 2_000, "comparison calculates invested change");
assertEqual(comparison.monthlyExpenses, -100, "comparison preserves favorable expense reduction");
assertEqual(comparison.monthlyResult, -1_700, "comparison calculates result change");
assertEqual(comparison.debtBalance, -1_000, "comparison calculates debt reduction");

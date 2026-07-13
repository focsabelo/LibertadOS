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

const financialInputs: FreedomInputs = {
  netWorth: 50_000,
  investedCapital: 20_000,
  estimatedMonthlyIncome: 2_000,
  desiredMonthlySpend: 1_000,
  monthlyContribution: 400,
  expectedAnnualReturn: 6,
};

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
assertEqual(draft.summary.baseMonthlyIncome, 2_000, "base income is explicit");
assertEqual(draft.summary.extraIncome, 300, "extra income only uses real monthly items");
assertEqual(draft.summary.monthlyIncome, 2_300, "income combines base and extra income");
assertEqual(draft.summary.monthlyExpenses, 800, "expenses use the selected month");
assertEqual(draft.summary.investmentAmount, 400, "investments use confirmed items");
assertEqual(draft.summary.monthlyResult, 1_400, "result subtracts expenses and debt pressure");
assertEqual(draft.summary.debtBalance, 23_000, "debt balance combines assets, businesses, and confirmed debt");
assertEqual(draft.summary.freedomNumber, 300_000, "freedom number keeps the product formula");
assertEqual(draft.summary.freedomProgressPercent, 16.67, "progress uses effective net worth");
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
assertEqual(comparison.monthlyResult, 300, "comparison calculates result change");
assertEqual(comparison.debtBalance, -1_000, "comparison calculates debt reduction");

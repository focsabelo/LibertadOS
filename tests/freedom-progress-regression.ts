import {
  analyzeMonthlyReview,
  analyzePartialWithdrawal,
  analyzeTargetPortfolio,
  calculateEffectiveInputs,
  confirmedTransactionsSummary,
  DEFAULT_TARGET_PORTFOLIO_SETTINGS,
  financialProgressPercentages,
  freedomNumber,
  freedomProgressMetrics,
  upsertPartialWithdrawalPolicyRule,
  type WealthAsset,
} from "../src/lib/finance";
import { buildMonthlyFinancialClosureDraft } from "../src/lib/monthly-financial-closures";

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
}

const targetAmount = freedomNumber(4000);
const progress = freedomProgressMetrics({
  netWorth: 1_100_000,
  investedCapital: 900000,
  targetAmount,
  monthlyContribution: 0,
  annualReturnPercent: 0,
});
assertEqual(progress.netWorthProgressPercent, 91.67, "net worth has its own progress");
const example = financialProgressPercentages({
  netWorth: 100_000, investedCapital: 60_000, freedomNumber: 900_000,
});
assertEqual(example.freedomProgressPercent, 6.67, "productive capital over the freedom number");
assertEqual(example.netWorthProgressPercent, 11.11, "net worth over the same target");
const noTarget = financialProgressPercentages({
  netWorth: 100_000, investedCapital: 60_000, freedomNumber: 0,
});
assertEqual(noTarget.freedomProgressPercent, 0, "missing target avoids division by zero");
assertEqual(noTarget.netWorthProgressPercent, 0, "missing target is safe for net worth");
const leveraged = financialProgressPercentages({
  netWorth: -100, investedCapital: 150_000, freedomNumber: 100_000,
});
assertEqual(leveraged.freedomProgressPercent, 100, "completion is capped at 100");
assertEqual(leveraged.netWorthProgressPercent, 0, "negative wealth has zero progress");

assertEqual(
  progress.currentAmount,
  900000,
  "freedom progress uses invested capital as current amount",
);
assertEqual(
  progress.completed,
  75,
  "freedom progress ignores higher net worth and uses invested capital",
);
assertEqual(
  progress.remaining,
  300000,
  "freedom remaining is measured against invested capital",
);

const balances: WealthAsset[] = [
  { id: "home", name: "Casa", category: "vivienda", estimatedValue: 100_000, debtBalance: 0, countsAsInvestmentCapital: false },
  { id: "car", name: "Auto", category: "vehiculo", estimatedValue: 15_000, debtBalance: 0, countsAsInvestmentCapital: false },
  { id: "cash", name: "Banco", category: "efectivo", estimatedValue: 5_000, debtBalance: 0, countsAsInvestmentCapital: false },
];
const base = {
  netWorth: 0, investedCapital: 0, estimatedMonthlyIncome: 1_500,
  desiredMonthlySpend: 3_000, monthlyContribution: 0, expectedAnnualReturn: 0,
};
const expenses = [{ type: "gasto", amount: 2_000, date: "2026-11-15", intent: "real" }];
const account = { wealthAssets: balances, investmentCapitalAmount: 30_000 };
const november = calculateEffectiveInputs(base, confirmedTransactionsSummary(expenses), account);
assertEqual(november.netWorth, 150_000, "a deficit cannot change registered balances");
const close = buildMonthlyFinancialClosureDraft({
  monthKey: "2026-11", transactions: expenses, financialInputs: november,
  wealthAssets: balances, portfolioAssets: [], ownedBusinesses: [],
});
assertEqual(close.summary.monthlyResult, -500, "the deficit remains in the monthly flow");
assertEqual(close.summary.netWorth, 150_000, "the closure keeps observed balances");
const decemberIncome = [{ type: "ingreso", amount: 800, date: "2026-12-02", intent: "real" }];
const history = [...expenses, ...decemberIncome];
const december = calculateEffectiveInputs(base, confirmedTransactionsSummary(history), account);
assertEqual(december.netWorth, november.netWorth, "new month and income do not change wealth");
assertEqual(analyzeMonthlyReview({
  transactions: history, today: new Date(2026, 11, 10), confirmedMonthlyIncome: base.estimatedMonthlyIncome,
}).savingsAmount, 2_300, "income still increases the monthly result");
const reconciled = balances.map((asset) => asset.id === "cash" ? { ...asset, estimatedValue: 4_500 } : asset);
assertEqual(calculateEffectiveInputs(base, confirmedTransactionsSummary(history), {
  ...account, wealthAssets: reconciled,
}).netWorth, 149_500, "updating the bank balance only counts the deficit once");
assertEqual(calculateEffectiveInputs(base, confirmedTransactionsSummary([]), {
  ...account, wealthAssets: balances.map((asset) => asset.id === "home" ? { ...asset, debtBalance: 20_000 } : asset),
}).netWorth, 130_000, "the mortgage is deducted once");
const contribution = [{ type: "inversion", amount: 500, date: "2026-11-20", intent: "real" as const, category: "etf_usa" }];
const portfolio = analyzeTargetPortfolio({
  ...DEFAULT_TARGET_PORTFOLIO_SETTINGS,
  manualAmounts: { ...DEFAULT_TARGET_PORTFOLIO_SETTINGS.manualAmounts, etf_usa: 30_000 },
}, contribution);
const transfer = calculateEffectiveInputs(base, confirmedTransactionsSummary(contribution), {
  wealthAssets: reconciled, investmentCapitalAmount: portfolio.totalCurrentAmount,
});
assertEqual(transfer.investedCapital, 30_500, "a confirmed contribution enters the portfolio once");
assertEqual(transfer.netWorth, 150_000, "after updating cash, a transfer preserves wealth");
const loan = confirmedTransactionsSummary([{
  type: "deuda", amount: 1_200, date: "2026-11-20", intent: "real",
  debt: { principal: 1_000, monthlyMarginImpact: 100 },
}]);
assertEqual(calculateEffectiveInputs(base, loan, account).netWorth, 149_000,
  "the loan principal is a liability, not the installment or total financing cost");
assertEqual(calculateEffectiveInputs(base, loan).netWorth, -1_000,
  "personal debts can exceed registered assets");
const pending = confirmedTransactionsSummary([
  { type: "deuda", amount: 10_000, intent: "intencion" },
  { type: "deuda", amount: 15_000, intent: "real", ignored: true },
  { type: "ahorro", amount: 400, intent: "real" },
]);
assertEqual(calculateEffectiveInputs(base, pending, account).netWorth, 150_000,
  "ignored or potential debts and cash flow entries never adjust balances");

const effectiveInputs = calculateEffectiveInputs(
  {
    netWorth: 1991,
    investedCapital: 0,
    estimatedMonthlyIncome: 0,
    desiredMonthlySpend: 0,
    monthlyContribution: 0,
    expectedAnnualReturn: 7,
  },
  {
    investedDelta: 300,
    recurringMonthlyExpenses: 0,
  },
  {
    wealthAssets: [
      {
        id: "cash",
        name: "Efectivo",
        category: "efectivo",
        estimatedValue: 1200,
        debtBalance: 0,
        countsAsInvestmentCapital: false,
      },
      {
        id: "car",
        name: "Auto",
        category: "vehiculo",
        estimatedValue: 5000,
        debtBalance: 1500,
        countsAsInvestmentCapital: false,
      },
    ],
  },
);

assertEqual(
  effectiveInputs.netWorth,
  5000,
  "explicit assets plus investments less associated debt",
);

const partialWithdrawal = analyzePartialWithdrawal({
  netWorth: 500000,
  investedCapital: 500000,
  monthlyWorkIncome: 4000,
});

assertEqual(
  partialWithdrawal.isEvaluationUnlocked,
  true,
  "US$500K net worth unlocks partial-withdrawal evaluation",
);
assertEqual(
  partialWithdrawal.annualWithdrawal,
  25000,
  "5% of US$500K produces US$25K annual withdrawal",
);
assertEqual(
  partialWithdrawal.monthlyWithdrawal,
  2083.33,
  "annual withdrawal is converted to its monthly equivalent",
);
assertEqual(
  partialWithdrawal.monthlyWorkReinvestment,
  800,
  "20% of monthly work income stays allocated to reinvestment",
);
assertEqual(
  partialWithdrawal.extendedGoalProgressPercent,
  50,
  "US$500K is halfway to the US$1M extended goal",
);

const illiquidNetWorthScenario = analyzePartialWithdrawal({
  netWorth: 600000,
  investedCapital: 200000,
  monthlyWorkIncome: 0,
});

assertEqual(
  illiquidNetWorthScenario.annualWithdrawal,
  10000,
  "withdrawal uses invested capital instead of total net worth",
);

const lockedScenario = analyzePartialWithdrawal({
  netWorth: 499000,
  investedCapital: 700000,
  monthlyWorkIncome: 0,
});

assertEqual(
  lockedScenario.isEvaluationUnlocked,
  false,
  "partial-withdrawal evaluation remains locked below US$500K net worth",
);
assertEqual(
  lockedScenario.distanceToEvaluationMilestone,
  1000,
  "locked evaluation exposes the distance to US$500K",
);

const cappedScenario = analyzePartialWithdrawal({
  netWorth: 2000000,
  investedCapital: 2000000,
  monthlyWorkIncome: 1000,
  annualWithdrawalPercent: 150,
  workReinvestmentPercent: -10,
});

assertEqual(
  cappedScenario.extendedGoalProgressPercent,
  100,
  "extended-goal progress is capped at 100%",
);
assertEqual(
  cappedScenario.annualWithdrawalPercent,
  100,
  "withdrawal rate is capped at 100%",
);
assertEqual(
  cappedScenario.workReinvestmentPercent,
  0,
  "negative work reinvestment is clamped to zero",
);

const activatedWithdrawalRules = upsertPartialWithdrawalPolicyRule([], {
  annualWithdrawalPercent: 5,
  workReinvestmentPercent: 20,
});

assertEqual(
  activatedWithdrawalRules.length,
  1,
  "activating partial withdrawal creates one policy rule",
);
assertEqual(
  activatedWithdrawalRules[0]?.id,
  "retiro-parcial-500k",
  "partial-withdrawal policy uses a stable id",
);
assertEqual(
  activatedWithdrawalRules[0]?.content.includes("5% anual"),
  true,
  "activated policy records the withdrawal rate",
);
assertEqual(
  activatedWithdrawalRules[0]?.content.includes("20% del ingreso laboral"),
  true,
  "activated policy records work reinvestment",
);

const updatedWithdrawalRules = upsertPartialWithdrawalPolicyRule(
  activatedWithdrawalRules,
  {
    annualWithdrawalPercent: 4,
    workReinvestmentPercent: 25,
  },
);

assertEqual(
  updatedWithdrawalRules.length,
  1,
  "reactivating partial withdrawal updates instead of duplicating the rule",
);
assertEqual(
  updatedWithdrawalRules[0]?.content.includes("4% anual"),
  true,
  "reactivating partial withdrawal updates the saved rate",
);

const consolidatedWithdrawalRules = upsertPartialWithdrawalPolicyRule(
  [
    ...activatedWithdrawalRules,
    {
      id: "retiro-parcial-500k-2",
      title: "Retiro parcial duplicado",
      content: "Version anterior normalizada.",
    },
    {
      id: "liquidez-minima",
      title: "Liquidez minima",
      content: "Mantener seis meses de gastos.",
    },
  ],
  {
    annualWithdrawalPercent: 5,
    workReinvestmentPercent: 20,
  },
);

assertEqual(
  consolidatedWithdrawalRules.filter((rule) =>
    rule.id.startsWith("retiro-parcial-500k"),
  ).length,
  1,
  "policy activation consolidates normalized duplicate withdrawal rules",
);
assertEqual(
  consolidatedWithdrawalRules.some((rule) => rule.id === "liquidez-minima"),
  true,
  "policy activation preserves unrelated custom rules",
);

import {
  analyzePartialWithdrawal,
  calculateEffectiveInputs,
  freedomNumber,
  freedomProgressMetrics,
  upsertPartialWithdrawalPolicyRule,
} from "../src/lib/finance";

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
}

const targetAmount = freedomNumber(4000);
const progress = freedomProgressMetrics({
  investedCapital: 900000,
  targetAmount,
  monthlyContribution: 0,
  annualReturnPercent: 0,
});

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
    netWorthDelta: 450,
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
  5450,
  "current net worth is explicit assets plus confirmed net worth changes and investments",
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

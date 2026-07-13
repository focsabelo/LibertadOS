import {
  analyzeMonthlyReview,
  freedomNumber,
  isRealTransaction,
  toMonthKey,
  type FreedomInputs,
  type MonthlyReviewTransaction,
  type OwnedBusiness,
  type TargetPortfolioAsset,
  type WealthAsset,
} from "./finance";

export type MonthlyFinancialClosureStatus = "draft" | "closed";

export type MonthlyFinancialClosureSummary = {
  baseMonthlyIncome: number;
  extraIncome: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  monthlyResult: number;
  savingRate: number;
  investmentAmount: number;
  debtAdded: number;
  debtBalance: number;
  netWorth: number;
  investedCapital: number;
  freedomNumber: number;
  freedomProgressPercent: number;
};

export type MonthlyFinancialClosurePortfolioItem = Pick<
  TargetPortfolioAsset,
  | "assetClass"
  | "label"
  | "isCustom"
  | "targetPercent"
  | "currentAmount"
  | "currentPercent"
>;

export type MonthlyFinancialClosureBusinessItem = Pick<
  OwnedBusiness,
  | "id"
  | "name"
  | "status"
  | "monthlyRevenue"
  | "monthlyCosts"
  | "cashBalance"
  | "debtBalance"
  | "estimatedValue"
> & {
  monthlyProfit: number;
};

export type MonthlyFinancialClosure = {
  id?: string;
  monthKey: string;
  status: MonthlyFinancialClosureStatus;
  version: number;
  sourceTransactionCutoff: string;
  summary: MonthlyFinancialClosureSummary;
  wealthSnapshot: WealthAsset[];
  portfolioSnapshot: MonthlyFinancialClosurePortfolioItem[];
  businessesSnapshot: MonthlyFinancialClosureBusinessItem[];
  note: string;
  closedAt?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type MonthlyFinancialClosureComparison = {
  netWorth: number;
  investedCapital: number;
  monthlyExpenses: number;
  monthlyResult: number;
  debtBalance: number;
};

export function buildMonthlyFinancialClosureDraft({
  monthKey,
  generatedAt = new Date().toISOString(),
  transactions,
  financialInputs,
  wealthAssets,
  portfolioAssets,
  ownedBusinesses,
  existingVersion = 1,
  note = "",
}: {
  monthKey: string;
  generatedAt?: string;
  transactions: MonthlyReviewTransaction[];
  financialInputs: FreedomInputs;
  wealthAssets: WealthAsset[];
  portfolioAssets: TargetPortfolioAsset[];
  ownedBusinesses: OwnedBusiness[];
  existingVersion?: number;
  note?: string;
}): MonthlyFinancialClosure {
  const monthlyReview = analyzeMonthlyReview({
    transactions,
    confirmedMonthlyIncome: financialInputs.estimatedMonthlyIncome,
    today: dateWithinMonth(monthKey),
  });
  const target = freedomNumber(financialInputs.desiredMonthlySpend);
  const debtBalance = totalDebtBalance({
    transactions,
    wealthAssets,
    ownedBusinesses,
  });

  return {
    monthKey,
    status: "draft",
    version: Math.max(1, Math.trunc(existingVersion)),
    sourceTransactionCutoff: generatedAt,
    summary: {
      baseMonthlyIncome: roundToTwo(financialInputs.estimatedMonthlyIncome),
      extraIncome: roundToTwo(
        monthlyReview.monthlyIncome - financialInputs.estimatedMonthlyIncome,
      ),
      monthlyIncome: monthlyReview.monthlyIncome,
      monthlyExpenses: monthlyReview.monthlyExpenses,
      monthlyResult: monthlyReview.savingsAmount,
      savingRate: monthlyReview.savingRate,
      investmentAmount: monthlyReview.investmentAmount,
      debtAdded: monthlyReview.debtAdded,
      debtBalance: roundToTwo(debtBalance),
      netWorth: roundToTwo(financialInputs.netWorth),
      investedCapital: roundToTwo(financialInputs.investedCapital),
      freedomNumber: roundToTwo(target),
      freedomProgressPercent:
        target > 0
          ? roundToTwo((Math.max(0, financialInputs.netWorth) / target) * 100)
          : 0,
    },
    wealthSnapshot: wealthAssets.map((asset) => ({ ...asset })),
    portfolioSnapshot: portfolioAssets.map((asset) => ({
      assetClass: asset.assetClass,
      label: asset.label,
      isCustom: asset.isCustom,
      targetPercent: roundToTwo(asset.targetPercent),
      currentAmount: roundToTwo(asset.currentAmount),
      currentPercent: roundToTwo(asset.currentPercent),
    })),
    businessesSnapshot: ownedBusinesses.map((business) => ({
      id: business.id,
      name: business.name,
      status: business.status,
      monthlyRevenue: roundToTwo(business.monthlyRevenue),
      monthlyCosts: roundToTwo(business.monthlyCosts),
      monthlyProfit: roundToTwo(
        business.monthlyRevenue - business.monthlyCosts,
      ),
      cashBalance: roundToTwo(business.cashBalance),
      debtBalance: roundToTwo(business.debtBalance),
      estimatedValue: roundToTwo(business.estimatedValue),
    })),
    note: note.trim(),
  };
}

export function isMonthClosable(monthKey: string, now = new Date()) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey)) {
    return false;
  }

  const currentMonthKey = `${now.getFullYear()}-${String(
    now.getMonth() + 1,
  ).padStart(2, "0")}`;

  return monthKey < currentMonthKey;
}

export function previousMonthKey(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth() - 1, 1)
    .toISOString()
    .slice(0, 7);
}

export function compareMonthlyFinancialClosures(
  current: MonthlyFinancialClosure,
  previous?: MonthlyFinancialClosure,
): MonthlyFinancialClosureComparison | undefined {
  if (!previous) {
    return undefined;
  }

  return {
    netWorth: roundToTwo(current.summary.netWorth - previous.summary.netWorth),
    investedCapital: roundToTwo(
      current.summary.investedCapital - previous.summary.investedCapital,
    ),
    monthlyExpenses: roundToTwo(
      current.summary.monthlyExpenses - previous.summary.monthlyExpenses,
    ),
    monthlyResult: roundToTwo(
      current.summary.monthlyResult - previous.summary.monthlyResult,
    ),
    debtBalance: roundToTwo(
      current.summary.debtBalance - previous.summary.debtBalance,
    ),
  };
}

function dateWithinMonth(monthKey: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey)) {
    return new Date(0);
  }

  return new Date(`${monthKey}-15T12:00:00`);
}

function totalDebtBalance({
  transactions,
  wealthAssets,
  ownedBusinesses,
}: {
  transactions: MonthlyReviewTransaction[];
  wealthAssets: WealthAsset[];
  ownedBusinesses: OwnedBusiness[];
}) {
  const assetDebt = wealthAssets.reduce(
    (total, asset) => total + nonNegative(asset.debtBalance),
    0,
  );
  const businessDebt = ownedBusinesses.reduce(
    (total, business) => total + nonNegative(business.debtBalance),
    0,
  );
  const confirmedDebt = transactions.reduce((total, transaction) => {
    if (
      transaction.type !== "deuda" ||
      !isRealTransaction(transaction) ||
      !toMonthKey(transaction.date)
    ) {
      return total;
    }

    return total + nonNegative(transaction.debt?.principal ?? transaction.amount);
  }, 0);

  return assetDebt + businessDebt + confirmedDebt;
}

function nonNegative(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function roundToTwo(value: number) {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

export const INCOME_DISTRIBUTION_RULE_SCOPE = "income_distribution";
export const MAX_INCOME_DISTRIBUTION_LABEL_LENGTH = 60;

const distributionBarPalette = [
  "bg-stone-700",
  "bg-amber-500",
  "bg-sky-700",
  "bg-stone-500",
  "bg-amber-700",
] as const;

export function incomeDistributionSegmentColor(
  isInvestment: boolean,
  index: number,
) {
  return isInvestment
    ? "bg-emerald-700"
    : distributionBarPalette[index % distributionBarPalette.length];
}

export type IncomeDistributionBucket = {
  id: string;
  label: string;
  percent: number;
  isInvestment: boolean;
};

export type IncomeDistributionRow = IncomeDistributionBucket & {
  displayLabel: string;
  targetAmount: number;
};

export type IncomeDistributionInvestmentComparison = {
  targetPercent: number;
  targetAmount: number;
  actualAmount: number;
  differenceAmount: number;
  bucketCount: number;
};

export type IncomeDistributionAnalysis = {
  buckets: IncomeDistributionRow[];
  totalPercent: number;
  remainingPercent: number;
  isBalanced: boolean;
  hasBuckets: boolean;
  baseIncome: number;
  allocatedAmount: number;
  investmentComparison?: IncomeDistributionInvestmentComparison;
};

function roundToTwo(value: number) {
  return Math.round(value * 100) / 100;
}

function clampPercent(value: unknown) {
  const numeric = typeof value === "number" ? value : Number(value);

  if (!Number.isFinite(numeric) || numeric <= 0) {
    return 0;
  }

  return roundToTwo(Math.min(100, numeric));
}

function nonNegativeFinite(value: number) {
  return Number.isFinite(value) && value > 0 ? roundToTwo(value) : 0;
}

export function normalizeIncomeDistribution(
  raw: unknown,
): IncomeDistributionBucket[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object" && Array.isArray((raw as { items?: unknown }).items)
      ? (raw as { items: unknown[] }).items
      : [];
  const usedIds = new Set<string>();
  const normalized: IncomeDistributionBucket[] = [];

  for (const [index, entry] of list.entries()) {
    if (!entry || typeof entry !== "object") {
      continue;
    }

    const record = entry as Partial<IncomeDistributionBucket>;
    const baseId =
      typeof record.id === "string" && record.id.trim()
        ? record.id.trim()
        : `dist-${index + 1}`;
    let id = baseId;
    let suffix = 2;

    while (usedIds.has(id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }

    usedIds.add(id);

    const label =
      typeof record.label === "string"
        ? record.label.trim().slice(0, MAX_INCOME_DISTRIBUTION_LABEL_LENGTH)
        : "";

    normalized.push({
      id,
      label,
      percent: clampPercent(record.percent),
      isInvestment: Boolean(record.isInvestment),
    });
  }

  return normalized;
}

export function createIncomeDistributionBucket(): IncomeDistributionBucket {
  const unique =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    id: `dist-${unique}`,
    label: "",
    percent: 0,
    isInvestment: false,
  };
}

export function createDefaultIncomeDistributionExample(): IncomeDistributionBucket[] {
  return [
    { id: "dist-inversiones", label: "Inversiones", percent: 50, isInvestment: true },
    { id: "dist-gastos-base", label: "Gastos base", percent: 30, isInvestment: false },
    { id: "dist-aportes-familia", label: "Aportes familia", percent: 10, isInvestment: false },
    { id: "dist-disfrute", label: "Disfrute", percent: 10, isInvestment: false },
  ];
}

export function analyzeIncomeDistribution({
  buckets,
  monthlyIncome,
  actualInvestment = 0,
}: {
  buckets: readonly IncomeDistributionBucket[];
  monthlyIncome: number;
  actualInvestment?: number;
}): IncomeDistributionAnalysis {
  const baseIncome = nonNegativeFinite(monthlyIncome);
  const actualAmount = nonNegativeFinite(actualInvestment);
  const rows: IncomeDistributionRow[] = buckets.map((bucket) => {
    const percent = clampPercent(bucket.percent);
    const trimmed = bucket.label.trim();

    return {
      ...bucket,
      percent,
      displayLabel: trimmed || "Destino sin nombre",
      targetAmount: roundToTwo((baseIncome * percent) / 100),
    };
  });
  const totalPercent = roundToTwo(
    rows.reduce((sum, bucket) => sum + bucket.percent, 0),
  );
  const remainingPercent = roundToTwo(100 - totalPercent);
  const allocatedAmount = roundToTwo(
    rows.reduce((sum, bucket) => sum + bucket.targetAmount, 0),
  );
  const investmentRows = rows.filter((bucket) => bucket.isInvestment);
  const investmentTargetPercent = roundToTwo(
    investmentRows.reduce((sum, bucket) => sum + bucket.percent, 0),
  );
  const investmentTargetAmount = roundToTwo(
    (baseIncome * investmentTargetPercent) / 100,
  );
  const investmentComparison =
    investmentRows.length > 0 && (baseIncome > 0 || actualAmount > 0)
      ? {
          targetPercent: investmentTargetPercent,
          targetAmount: investmentTargetAmount,
          actualAmount,
          differenceAmount: roundToTwo(actualAmount - investmentTargetAmount),
          bucketCount: investmentRows.length,
        }
      : undefined;

  return {
    buckets: rows,
    totalPercent,
    remainingPercent,
    isBalanced: rows.length > 0 && Math.abs(remainingPercent) <= 0.01,
    hasBuckets: rows.length > 0,
    baseIncome,
    allocatedAmount,
    investmentComparison,
  };
}

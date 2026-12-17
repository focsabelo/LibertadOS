import { DEFAULT_WEALTH_MILESTONES } from "./constants";
import { completionPercent, estimateYearsToTarget } from "./fire";
import type {
  MilestoneProgress,
  WealthMilestone,
  WealthMilestoneBasis,
  WealthRoadmapAnalysis,
  WealthRoadmapInputs,
  WealthRoadmapValueKind,
} from "./types";

export const WEALTH_MILESTONE_BASES: readonly WealthMilestoneBasis[] = [
  "bot_operational_capital",
  "invested_capital",
  "net_worth",
  "manual",
  "section8_property_count",
  "positive_cash_flow_property_count",
];

export const MAX_WEALTH_MILESTONE_LABEL_LENGTH = 120;

export type WealthMilestoneDraft = {
  label: string;
  targetAmount: number;
  basis: WealthMilestoneBasis;
  manualCurrentAmount?: number;
};

export function milestoneValueKindForBasis(
  basis: WealthMilestoneBasis,
): WealthRoadmapValueKind {
  return basis === "section8_property_count" ||
    basis === "positive_cash_flow_property_count"
    ? "properties"
    : "usd";
}

export function isManualCurrentMilestoneBasis(basis: WealthMilestoneBasis) {
  return (
    basis === "manual" ||
    basis === "section8_property_count" ||
    basis === "positive_cash_flow_property_count"
  );
}

export function analyzeWealthRoadmap(
  inputs: WealthRoadmapInputs,
): WealthRoadmapAnalysis {
  const milestones = (inputs.milestones ?? DEFAULT_WEALTH_MILESTONES).map(
    (milestone) => normalizeWealthMilestone(milestone),
  );
  const progressItems = milestones.reduce<MilestoneProgress[]>(
    (items, milestone) => {
      const priorMilestonesCompleted = items.every((item) => item.isReached);
      items.push(analyzeMilestoneProgress(milestone, inputs, priorMilestonesCompleted));
      return items;
    },
    [],
  );
  const nextMilestone = progressItems.find((milestone) => !milestone.isReached);
  const milestonesWithNext = progressItems.map((milestone) => ({
    ...milestone,
    isNext: milestone.milestone.id === nextMilestone?.milestone.id,
  }));

  return {
    milestones: milestonesWithNext,
    nextMilestone: milestonesWithNext.find((milestone) => milestone.isNext),
  };
}

function analyzeMilestoneProgress(
  milestone: WealthMilestone,
  inputs: WealthRoadmapInputs,
  priorMilestonesCompleted = true,
): MilestoneProgress {
  const currentAmount = roadmapCurrentAmount(milestone, inputs);
  const targetAmount = Math.max(0, milestone.targetAmount);
  const distanceAmount = Math.max(0, targetAmount - currentAmount);
  const isReached = distanceAmount === 0;
  const status = roadmapStatus({
    currentAmount,
    isReached,
    priorMilestonesCompleted,
  });
  const estimatedYears = estimateYearsToTarget({
    currentAmount,
    targetAmount,
    monthlyContribution: inputs.monthlyContribution,
    annualReturnPercent: inputs.annualReturnPercent,
  });
  const simulatedEstimatedYears =
    inputs.simulatedMonthlyContribution !== undefined
      ? estimateYearsToTarget({
          currentAmount,
          targetAmount,
          monthlyContribution: inputs.simulatedMonthlyContribution,
          annualReturnPercent: inputs.annualReturnPercent,
        })
      : undefined;

  return {
    milestone,
    currentAmount,
    distanceAmount,
    progressPercent: completionPercent(currentAmount, targetAmount),
    title: milestone.label,
    description: milestone.description ?? "",
    currentValue: currentAmount,
    targetValue: targetAmount,
    progressPercentage: completionPercent(currentAmount, targetAmount),
    status,
    missingAmount: distanceAmount,
    unlockConditions: milestone.unlockConditions ?? [],
    riskNotes: milestone.riskNotes ?? [],
    readingRule:
      milestone.readingRule ??
      "El progreso real usa datos confirmados; la simulacion solo estima fechas.",
    valueKind: milestone.valueKind ?? "usd",
    estimatedMonths: yearsToMonths(estimatedYears),
    simulatedEstimatedMonths:
      simulatedEstimatedYears !== undefined
        ? yearsToMonths(simulatedEstimatedYears)
        : undefined,
    isReached,
    isNext: false,
  };
}

function normalizeWealthMilestone(milestone: WealthMilestone): WealthMilestone {
  return {
    ...milestone,
    targetAmount: Math.max(0, milestone.targetAmount),
  };
}

function roadmapCurrentAmount(
  milestone: WealthMilestone,
  inputs: Pick<
    WealthRoadmapInputs,
    | "netWorth"
    | "investedCapital"
    | "botOperationalCapital"
    | "section8PropertyCount"
    | "positiveCashFlowPropertyCount"
  >,
) {
  if (milestone.basis === "manual") {
    return Math.max(0, milestone.manualCurrentAmount ?? 0);
  }

  if (milestone.basis === "invested_capital") {
    return Math.max(0, inputs.investedCapital);
  }

  if (milestone.basis === "bot_operational_capital") {
    return Math.max(0, inputs.botOperationalCapital ?? 0);
  }

  if (milestone.basis === "section8_property_count") {
    return Math.max(
      0,
      milestone.manualCurrentAmount ?? inputs.section8PropertyCount ?? 0,
    );
  }

  if (milestone.basis === "positive_cash_flow_property_count") {
    return Math.max(
      0,
      milestone.manualCurrentAmount ?? inputs.positiveCashFlowPropertyCount ?? 0,
    );
  }

  return Math.max(0, inputs.netWorth);
}

function roadmapStatus({
  currentAmount,
  isReached,
  priorMilestonesCompleted,
}: {
  currentAmount: number;
  isReached: boolean;
  priorMilestonesCompleted: boolean;
}) {
  if (isReached) {
    return "completed";
  }

  if (!priorMilestonesCompleted) {
    return "locked";
  }

  return currentAmount > 0 ? "in_progress" : "enabled";
}

function yearsToMonths(years: number) {
  if (!Number.isFinite(years)) {
    return Number.POSITIVE_INFINITY;
  }

  return Math.max(0, years * 12);
}

export function normalizeWealthMilestones(
  raw: unknown,
): WealthMilestone[] | undefined {
  if (!Array.isArray(raw)) {
    return undefined;
  }

  const normalized = raw
    .map((entry, index): WealthMilestone | undefined => {
      if (!entry || typeof entry !== "object") {
        return undefined;
      }

      const record = entry as Partial<WealthMilestone>;
      const id =
        typeof record.id === "string" && record.id.trim()
          ? record.id.trim()
          : `milestone-${index + 1}`;
      const defaultMatch = DEFAULT_WEALTH_MILESTONES.find((item) => item.id === id);
      const rawLabel = typeof record.label === "string" ? record.label.trim() : "";
      const label = (rawLabel || defaultMatch?.label || "").slice(
        0,
        MAX_WEALTH_MILESTONE_LABEL_LENGTH,
      );

      if (!label) {
        return undefined;
      }

      const basis = WEALTH_MILESTONE_BASES.includes(
        record.basis as WealthMilestoneBasis,
      )
        ? (record.basis as WealthMilestoneBasis)
        : defaultMatch?.basis ?? "manual";
      const parsedTarget = Number(record.targetAmount);
      const targetAmount =
        Number.isFinite(parsedTarget) && parsedTarget > 0
          ? parsedTarget
          : defaultMatch?.targetAmount ?? 1;
      const valueKind = milestoneValueKindForBasis(basis);
      const parsedManual =
        record.manualCurrentAmount === undefined || record.manualCurrentAmount === null
          ? undefined
          : Number(record.manualCurrentAmount);
      const manualCurrentAmount =
        isManualCurrentMilestoneBasis(basis) &&
        parsedManual !== undefined &&
        Number.isFinite(parsedManual)
          ? Math.max(0, parsedManual)
          : undefined;
      const setupCostAmount =
        typeof record.setupCostAmount === "number" &&
        Number.isFinite(record.setupCostAmount) &&
        record.setupCostAmount >= 0
          ? record.setupCostAmount
          : undefined;
      const operationalTargetAmount =
        typeof record.operationalTargetAmount === "number" &&
        Number.isFinite(record.operationalTargetAmount) &&
        record.operationalTargetAmount >= 0
          ? record.operationalTargetAmount
          : undefined;

      const item: WealthMilestone = {
        id,
        label,
        targetAmount,
        basis,
        valueKind,
      };

      if (manualCurrentAmount !== undefined) {
        item.manualCurrentAmount = manualCurrentAmount;
      }
      if (typeof record.description === "string") {
        item.description = record.description;
      }
      if (setupCostAmount !== undefined) {
        item.setupCostAmount = setupCostAmount;
      }
      if (operationalTargetAmount !== undefined) {
        item.operationalTargetAmount = operationalTargetAmount;
      }
      if (Array.isArray(record.unlockConditions)) {
        item.unlockConditions = record.unlockConditions.filter(
          (value): value is string => typeof value === "string",
        );
      }
      if (Array.isArray(record.riskNotes)) {
        item.riskNotes = record.riskNotes.filter(
          (value): value is string => typeof value === "string",
        );
      }
      if (typeof record.readingRule === "string") {
        item.readingRule = record.readingRule;
      }

      return item;
    })
    .filter((item): item is WealthMilestone => Boolean(item));

  if (normalized.length === 0) {
    return undefined;
  }

  return areWealthMilestonesDefault(normalized) ? undefined : normalized;
}

export function isWealthMilestoneCustomized(milestone: WealthMilestone): boolean {
  const defaultMatch = DEFAULT_WEALTH_MILESTONES.find(
    (item) => item.id === milestone.id,
  );

  if (!defaultMatch) {
    return false;
  }

  return !wealthMilestonesMatch(milestone, defaultMatch);
}

export function applyWealthMilestoneUpdate(
  milestones: readonly WealthMilestone[],
  milestoneId: string,
  draft: WealthMilestoneDraft,
): WealthMilestone[] | undefined {
  const nextLabel = draft.label.trim().slice(0, MAX_WEALTH_MILESTONE_LABEL_LENGTH);
  const nextTarget = Number.isFinite(draft.targetAmount) && draft.targetAmount > 0
    ? draft.targetAmount
    : 1;
  const nextBasis = draft.basis;
  const nextValueKind = milestoneValueKindForBasis(nextBasis);
  const nextManualCurrent =
    isManualCurrentMilestoneBasis(nextBasis) &&
    draft.manualCurrentAmount !== undefined &&
    Number.isFinite(draft.manualCurrentAmount)
      ? Math.max(0, draft.manualCurrentAmount)
      : undefined;

  const updated = milestones.map((existing): WealthMilestone => {
    if (existing.id !== milestoneId) {
      return { ...existing };
    }

    const defaultMatch = DEFAULT_WEALTH_MILESTONES.find(
      (item) => item.id === existing.id,
    );
    const basisChanged = nextBasis !== existing.basis;
    const targetChanged = nextTarget !== existing.targetAmount;
    const labelChanged = nextLabel !== existing.label;
    const clearSetupBreakdown = basisChanged || targetChanged;
    const clearDefaultDescription =
      (basisChanged || targetChanged || labelChanged) &&
      defaultMatch !== undefined &&
      existing.description === defaultMatch.description;

    const next: WealthMilestone = {
      ...existing,
      label: nextLabel || existing.label,
      targetAmount: nextTarget,
      basis: nextBasis,
      valueKind: nextValueKind,
      manualCurrentAmount: nextManualCurrent,
      setupCostAmount: clearSetupBreakdown ? undefined : existing.setupCostAmount,
      operationalTargetAmount: clearSetupBreakdown
        ? undefined
        : existing.operationalTargetAmount,
      description: clearDefaultDescription ? "" : existing.description,
      readingRule: basisChanged ? defaultReadingRuleForBasis(nextBasis) : existing.readingRule,
    };

    if (next.manualCurrentAmount === undefined) delete next.manualCurrentAmount;
    if (next.setupCostAmount === undefined) delete next.setupCostAmount;
    if (next.operationalTargetAmount === undefined) delete next.operationalTargetAmount;
    if (next.description === undefined) delete next.description;
    if (next.readingRule === undefined) delete next.readingRule;

    return next;
  });

  return areWealthMilestonesDefault(updated) ? undefined : updated;
}

export function restoreDefaultWealthMilestone(
  milestones: readonly WealthMilestone[],
  milestoneId: string,
): WealthMilestone[] | undefined {
  const defaultMatch = DEFAULT_WEALTH_MILESTONES.find(
    (item) => item.id === milestoneId,
  );

  if (!defaultMatch) {
    const copy = milestones.map((item) => ({ ...item }));
    return areWealthMilestonesDefault(copy) ? undefined : copy;
  }

  const restored = milestones.map((item) =>
    item.id === milestoneId ? { ...defaultMatch } : { ...item },
  );

  return areWealthMilestonesDefault(restored) ? undefined : restored;
}

function areWealthMilestonesDefault(milestones: readonly WealthMilestone[]) {
  if (milestones.length !== DEFAULT_WEALTH_MILESTONES.length) {
    return false;
  }

  return milestones.every((milestone, index) =>
    wealthMilestonesMatch(milestone, DEFAULT_WEALTH_MILESTONES[index]),
  );
}

function wealthMilestonesMatch(a: WealthMilestone, b: WealthMilestone) {
  return (
    a.id === b.id &&
    a.label === b.label &&
    a.targetAmount === b.targetAmount &&
    a.basis === b.basis &&
    (a.valueKind ?? milestoneValueKindForBasis(a.basis)) ===
      (b.valueKind ?? milestoneValueKindForBasis(b.basis)) &&
    a.manualCurrentAmount === b.manualCurrentAmount &&
    a.setupCostAmount === b.setupCostAmount &&
    a.operationalTargetAmount === b.operationalTargetAmount
  );
}

function defaultReadingRuleForBasis(basis: WealthMilestoneBasis) {
  if (basis === "manual") {
    return "Seguimiento manual solo para este hito; no modifica patrimonio, inversiones ni movimientos.";
  }

  if (basis === "invested_capital") {
    return "Usa el capital de inversiones y activos productivos confirmados.";
  }

  if (basis === "net_worth") {
    return "Usa patrimonio neto confirmado: activos reales menos deudas reales.";
  }

  if (basis === "bot_operational_capital") {
    return "Solo cuenta capital operativo real confirmado en el bot.";
  }

  if (basis === "section8_property_count") {
    return "Cuenta propiedades Section 8 confirmadas.";
  }

  return "Cuenta propiedades con cash flow neto positivo y gastos reales.";
}

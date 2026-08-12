import { clampPercent } from "./fire";
import { normalizePositiveNumber, roundToTwo } from "./utils";

export const ACCUMULATION_DISTRIBUTION_TARGET = 450000;
export const DEFAULT_TRAJECTORY_ANNUAL_YIELD_PERCENT = 5;

export const ACCUMULATION_DISTRIBUTION_ALLOCATION = [
  {
    id: "distribution_etfs",
    label: "ETFs de distribucion",
    percent: 60,
  },
  {
    id: "other_investments",
    label: "Otras inversiones",
    percent: 15,
  },
  {
    id: "real_estate",
    label: "Sector inmobiliario",
    percent: 25,
  },
] as const;

export type AccumulationDistributionTrajectory = {
  phase: "accumulation" | "distribution";
  targetAmount: number;
  currentInvestedCapital: number;
  distanceToTarget: number;
  progressPercent: number;
  scenarioBase: number;
  annualYieldPercent: number;
  annualIncome: number;
  monthlyIncome: number;
  allocations: Array<{
    id: (typeof ACCUMULATION_DISTRIBUTION_ALLOCATION)[number]["id"];
    label: string;
    percent: number;
    amount: number;
  }>;
};

export function analyzeAccumulationDistributionTrajectory({
  investedCapital,
  annualYieldPercent = DEFAULT_TRAJECTORY_ANNUAL_YIELD_PERCENT,
}: {
  investedCapital: number;
  annualYieldPercent?: number;
}): AccumulationDistributionTrajectory {
  const currentInvestedCapital = normalizePositiveNumber(investedCapital);
  const normalizedAnnualYieldPercent = clampPercent(annualYieldPercent);
  const isDistributionPhase =
    currentInvestedCapital >= ACCUMULATION_DISTRIBUTION_TARGET;
  const scenarioBase = isDistributionPhase
    ? currentInvestedCapital
    : ACCUMULATION_DISTRIBUTION_TARGET;
  const annualIncome = roundToTwo(
    (scenarioBase * normalizedAnnualYieldPercent) / 100,
  );

  return {
    phase: isDistributionPhase ? "distribution" : "accumulation",
    targetAmount: ACCUMULATION_DISTRIBUTION_TARGET,
    currentInvestedCapital,
    distanceToTarget: roundToTwo(
      Math.max(0, ACCUMULATION_DISTRIBUTION_TARGET - currentInvestedCapital),
    ),
    progressPercent: roundToTwo(
      clampPercent(
        (currentInvestedCapital / ACCUMULATION_DISTRIBUTION_TARGET) * 100,
      ),
    ),
    scenarioBase,
    annualYieldPercent: normalizedAnnualYieldPercent,
    annualIncome,
    monthlyIncome: roundToTwo(annualIncome / 12),
    allocations: ACCUMULATION_DISTRIBUTION_ALLOCATION.map((allocation) => ({
      ...allocation,
      amount: roundToTwo((scenarioBase * allocation.percent) / 100),
    })),
  };
}

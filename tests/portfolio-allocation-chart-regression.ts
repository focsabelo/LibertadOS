import { buildPortfolioAllocationModel } from "../src/components/libertad-dashboard/portfolio-allocation-model";
import {
  DEFAULT_TARGET_PORTFOLIO_SETTINGS,
  type TargetPortfolioAnalysis,
} from "../src/lib/finance";

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

function analysisWithTargets(
  targets: Array<{
    assetClass: string;
    label: string;
    currentPercent: number;
    targetPercent: number;
  }>,
  totalCurrentAmount = 1_000,
): TargetPortfolioAnalysis {
  const assets = targets.map((asset) => ({
    ...asset,
    isCustom: false,
    snapshotAmount: 0,
    movementAmount: 0,
    currentAmount: (totalCurrentAmount * asset.currentPercent) / 100,
    currentSource: "snapshot" as const,
    expectedAmount: (totalCurrentAmount * asset.targetPercent) / 100,
    imbalanceAmount: 0,
    imbalancePercent: asset.currentPercent - asset.targetPercent,
    status:
      asset.currentPercent > asset.targetPercent
        ? ("sobrepeso" as const)
        : asset.currentPercent < asset.targetPercent
          ? ("bajo_peso" as const)
          : ("alineado" as const),
  }));
  const targetTotalPercent = assets.reduce(
    (total, asset) => total + asset.targetPercent,
    0,
  );

  return {
    assets,
    policy: {
      ...DEFAULT_TARGET_PORTFOLIO_SETTINGS.policy,
      monthlyContributionTarget: 0,
      salaryInvestmentPercent: 0,
      rebalanceFrequency: "mensual",
      automaticInvestmentRule: "",
      indexCoreRule: "",
      incomeIncreaseRule: "",
      weeklyReviewRule: "",
      drawdownRule: "",
      strongRallyRule: "",
      bitcoinRule: "",
      goldRule: "",
      individualStocksRule: "",
      realEstateRule: "",
      noTouchRule: "",
      changeFriction: "none",
    },
    targetTotalPercent,
    targetWarning: targetTotalPercent !== 100,
    totalCurrentAmount,
    alignedCount: assets.filter((asset) => asset.status === "alineado").length,
    overweightCount: assets.filter((asset) => asset.status === "sobrepeso").length,
    underweightCount: assets.filter((asset) => asset.status === "bajo_peso").length,
  };
}

const withEmptyHolding = buildPortfolioAllocationModel(
  analysisWithTargets([
    {
      assetClass: "etf_usa",
      label: "ETF USA",
      currentPercent: 100,
      targetPercent: 60,
    },
    {
      assetClass: "oro",
      label: "Oro",
      currentPercent: 0,
      targetPercent: 40,
    },
  ]),
);

assert(
  withEmptyHolding.segments.length === 2,
  "the chart model should retain target assets with zero current allocation",
);
assert(
  withEmptyHolding.segments[1]?.currentWidthPercent === 0 &&
    withEmptyHolding.segments[1]?.targetWidthPercent === 40,
  "a missing holding should remain visible in the objective allocation",
);

const underAllocated = buildPortfolioAllocationModel(
  analysisWithTargets([
    {
      assetClass: "etf_usa",
      label: "ETF USA",
      currentPercent: 60,
      targetPercent: 50,
    },
    {
      assetClass: "oro",
      label: "Oro",
      currentPercent: 40,
      targetPercent: 30,
    },
  ]),
);

assert(
  underAllocated.unassignedTargetPercent === 20 &&
    underAllocated.unassignedTargetWidthPercent === 20,
  "targets below 100% should expose the unassigned portion",
);

const overAllocated = buildPortfolioAllocationModel(
  analysisWithTargets([
    {
      assetClass: "etf_usa",
      label: "ETF USA",
      currentPercent: 60,
      targetPercent: 70,
    },
    {
      assetClass: "oro",
      label: "Oro",
      currentPercent: 40,
      targetPercent: 50,
    },
  ]),
);
const overAllocatedWidth = overAllocated.segments.reduce(
  (total, segment) => total + segment.targetWidthPercent,
  0,
);

assert(
  overAllocated.excessTargetPercent === 20,
  "targets above 100% should report the exact excess",
);
assert(
  Math.abs(overAllocatedWidth - 100) < 0.001,
  "targets above 100% should scale proportionally into the available width",
);

const withoutCapital = buildPortfolioAllocationModel(
  analysisWithTargets(
    [
      {
        assetClass: "etf_usa",
        label: "ETF USA",
        currentPercent: 0,
        targetPercent: 100,
      },
    ],
    0,
  ),
);

assert(
  withoutCapital.hasCurrentAllocation === false &&
    withoutCapital.hasTargetAllocation === true,
  "the chart should distinguish missing current capital from configured targets",
);

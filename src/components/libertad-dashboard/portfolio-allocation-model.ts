import type {
  PortfolioBalanceStatus,
  TargetPortfolioAnalysis,
} from "@/lib/finance";

export type PortfolioAllocationSegment = {
  assetClass: string;
  label: string;
  currentPercent: number;
  targetPercent: number;
  currentWidthPercent: number;
  targetWidthPercent: number;
  status: PortfolioBalanceStatus;
};

export type PortfolioAllocationModel = {
  segments: PortfolioAllocationSegment[];
  hasCurrentAllocation: boolean;
  hasTargetAllocation: boolean;
  unassignedTargetPercent: number;
  unassignedTargetWidthPercent: number;
  excessTargetPercent: number;
};

function normalizedPercent(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

export function buildPortfolioAllocationModel(
  analysis: TargetPortfolioAnalysis,
): PortfolioAllocationModel {
  const targetTotal = normalizedPercent(analysis.targetTotalPercent);
  const targetScale = Math.max(100, targetTotal);
  const hasCurrentAllocation =
    analysis.totalCurrentAmount > 0 &&
    analysis.assets.some(
      (asset) => normalizedPercent(asset.currentPercent) > 0,
    );
  const hasTargetAllocation = targetTotal > 0;

  return {
    segments: analysis.assets.map((asset) => {
      const currentPercent = normalizedPercent(asset.currentPercent);
      const targetPercent = normalizedPercent(asset.targetPercent);

      return {
        assetClass: asset.assetClass,
        label: asset.label,
        currentPercent,
        targetPercent,
        currentWidthPercent: hasCurrentAllocation ? currentPercent : 0,
        targetWidthPercent:
          hasTargetAllocation && targetScale > 0
            ? (targetPercent / targetScale) * 100
            : 0,
        status: asset.status,
      };
    }),
    hasCurrentAllocation,
    hasTargetAllocation,
    unassignedTargetPercent: Math.max(0, 100 - targetTotal),
    unassignedTargetWidthPercent: Math.max(0, 100 - targetTotal),
    excessTargetPercent: Math.max(0, targetTotal - 100),
  };
}

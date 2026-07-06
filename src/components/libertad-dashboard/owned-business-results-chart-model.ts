import type { OwnedBusiness } from "@/lib/finance";

export type OwnedBusinessResultsChartPoint = {
  id: string;
  label: string;
  revenue: number;
  costs: number;
  profit: number;
};

export type OwnedBusinessResultsChartModel = {
  hasData: boolean;
  scaleMax: number;
  totalRevenue: number;
  totalCosts: number;
  totalProfit: number;
  points: OwnedBusinessResultsChartPoint[];
};

function normalizePositive(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function roundToTwo(value: number) {
  return Math.round(value * 100) / 100;
}

export function buildOwnedBusinessResultsChartModel(
  businesses: OwnedBusiness[],
): OwnedBusinessResultsChartModel {
  const points = businesses.map((business, index) => {
    const revenue = roundToTwo(normalizePositive(business.monthlyRevenue));
    const costs = roundToTwo(normalizePositive(business.monthlyCosts));

    return {
      id: business.id,
      label: business.name.trim() || `Negocio ${index + 1}`,
      revenue,
      costs,
      profit: roundToTwo(revenue - costs),
    };
  });
  const totals = points.reduce(
    (summary, point) => ({
      revenue: summary.revenue + point.revenue,
      costs: summary.costs + point.costs,
      profit: summary.profit + point.profit,
    }),
    { revenue: 0, costs: 0, profit: 0 },
  );
  const scaleMax = points.reduce(
    (maximum, point) =>
      Math.max(maximum, point.revenue, point.costs, Math.abs(point.profit)),
    0,
  );

  return {
    hasData: points.some((point) => point.revenue > 0 || point.costs > 0),
    scaleMax: roundToTwo(scaleMax),
    totalRevenue: roundToTwo(totals.revenue),
    totalCosts: roundToTwo(totals.costs),
    totalProfit: roundToTwo(totals.profit),
    points,
  };
}

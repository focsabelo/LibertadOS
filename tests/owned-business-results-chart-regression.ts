import { buildOwnedBusinessResultsChartModel } from "../src/components/libertad-dashboard/owned-business-results-chart-model";
import type { OwnedBusiness } from "../src/lib/finance";
import { readFileSync } from "node:fs";

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

function business(overrides: Partial<OwnedBusiness>): OwnedBusiness {
  return {
    id: "business",
    name: "Negocio",
    status: "activo",
    monthlyRevenue: 0,
    monthlyCosts: 0,
    cashBalance: 0,
    capitalContributed: 0,
    ownerWithdrawals: 0,
    reinvestedAmount: 0,
    debtBalance: 0,
    estimatedValue: 0,
    valuationConfidence: "baja",
    monthlyHours: 0,
    notes: "",
    ...overrides,
  };
}

const model = buildOwnedBusinessResultsChartModel([
  business({ id: "agency", name: "Agencia", monthlyRevenue: 5_000, monthlyCosts: 3_200 }),
  business({ id: "store", name: "Tienda", monthlyRevenue: 1_500, monthlyCosts: 2_100 }),
  business({ id: "invalid", name: "", monthlyRevenue: Number.NaN, monthlyCosts: -200 }),
]);

assert(model.hasData, "business cash-flow values should enable the chart");
assert(
  JSON.stringify(model.points.map(({ id, label, revenue, costs, profit }) => ({
    id,
    label,
    revenue,
    costs,
    profit,
  }))) ===
    JSON.stringify([
      { id: "agency", label: "Agencia", revenue: 5_000, costs: 3_200, profit: 1_800 },
      { id: "store", label: "Tienda", revenue: 1_500, costs: 2_100, profit: -600 },
      { id: "invalid", label: "Negocio 3", revenue: 0, costs: 0, profit: 0 },
    ]),
  "the model should preserve business order, normalize amounts, and expose losses as negative",
);
assert(
  model.totalProfit === 1_200,
  "the chart total should reconcile all business profits and losses",
);
assert(
  model.scaleMax === 5_000,
  "all separated business charts should share one comparable scale",
);

const empty = buildOwnedBusinessResultsChartModel([]);

assert(
  empty.hasData === false && empty.points.length === 0 && empty.totalProfit === 0,
  "an empty business list should produce an explicit empty state",
);

const businessPanelSource = readFileSync(
  "src/components/libertad-dashboard/owned-businesses-panel.tsx",
  "utf8",
);

assert(
  !businessPanelSource.includes("Horas mes"),
  "owned-business forms should not render the removed monthly-hours field",
);

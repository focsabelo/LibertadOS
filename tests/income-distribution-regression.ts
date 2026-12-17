import { readFileSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  analyzeIncomeDistribution,
  createDefaultIncomeDistributionExample,
  INCOME_DISTRIBUTION_RULE_SCOPE,
  normalizeIncomeDistribution,
} from "../src/lib/income-distribution";
import {
  createDefaultDashboardData,
  normalizeDashboardData,
  saveIncomeDistribution,
} from "../src/lib/supabase-persistence";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

assert(
  createDefaultDashboardData().incomeDistribution.length === 0,
  "default dashboard data should start with an empty income distribution",
);

const normalized = normalizeIncomeDistribution({
  items: [
    { id: "inv", label: "  Inversiones  ", percent: 50, isInvestment: true },
    { id: "inv", label: "Aportes mamá", percent: 10.555, isInvestment: false },
    { id: "", label: "Disfrute", percent: 150 },
    { id: "neg", label: "Negativo", percent: -20 },
    { id: "blank", label: "   ", percent: 5 },
    null,
    "invalid",
  ],
});
assert(
  normalized.length === 5 &&
    normalized[0]?.label === "Inversiones" &&
    normalized[0]?.isInvestment === true &&
    normalized[1]?.id === "inv-2" &&
    normalized[1]?.percent === 10.56 &&
    normalized[2]?.percent === 100 &&
    normalized[3]?.percent === 0 &&
    normalized[4]?.label === "",
  "normalizeIncomeDistribution should deduplicate ids, trim labels, clamp percentages, and skip invalid entries",
);

const example = createDefaultIncomeDistributionExample();
const balanced = analyzeIncomeDistribution({
  buckets: example,
  monthlyIncome: 365.97,
  actualInvestment: 133,
});
assert(
  balanced.hasBuckets &&
    balanced.isBalanced &&
    balanced.totalPercent === 100 &&
    balanced.remainingPercent === 0 &&
    balanced.buckets[0]?.targetAmount === 182.99 &&
    balanced.buckets[1]?.targetAmount === 109.79 &&
    balanced.buckets[2]?.targetAmount === 36.6 &&
    balanced.buckets[3]?.targetAmount === 36.6 &&
    balanced.investmentComparison?.targetPercent === 50 &&
    balanced.investmentComparison?.targetAmount === 182.99 &&
    balanced.investmentComparison?.actualAmount === 133 &&
    balanced.investmentComparison?.differenceAmount === -49.99,
  "analyzeIncomeDistribution should compute target USD amounts and compare investment against actual",
);

const multiInvestment = analyzeIncomeDistribution({
  buckets: [
    { id: "etf", label: "ETF", percent: 40, isInvestment: true },
    { id: "btc", label: "Cripto", percent: 10, isInvestment: true },
    { id: "base", label: "Base", percent: 30, isInvestment: false },
  ],
  monthlyIncome: 1_000,
  actualInvestment: 600,
});
assert(
  !multiInvestment.isBalanced &&
    multiInvestment.totalPercent === 80 &&
    multiInvestment.remainingPercent === 20 &&
    multiInvestment.investmentComparison?.bucketCount === 2 &&
    multiInvestment.investmentComparison?.targetPercent === 50 &&
    multiInvestment.investmentComparison?.targetAmount === 500 &&
    multiInvestment.investmentComparison?.differenceAmount === 100,
  "multiple investment buckets should sum into one investment target and report unbalanced totals",
);

const withoutIncome = analyzeIncomeDistribution({
  buckets: [{ id: "blank", label: "", percent: 25, isInvestment: false }],
  monthlyIncome: 0,
});
assert(
  withoutIncome.buckets[0]?.displayLabel === "Destino sin nombre" &&
    withoutIncome.buckets[0]?.targetAmount === 0 &&
    withoutIncome.investmentComparison === undefined,
  "empty label and zero income should render a safe fallback label and zero amounts",
);

const restored = normalizeDashboardData({
  rules: [
    {
      scope: INCOME_DISTRIBUTION_RULE_SCOPE,
      data: { items: example },
    },
  ],
});
assert(
  restored.incomeDistribution.length === 4 &&
    restored.incomeDistribution[0]?.label === "Inversiones",
  "normalizeDashboardData should restore income_distribution from investment_rules",
);

let upsertPayload: Record<string, unknown> | undefined;
let upsertOptions: Record<string, unknown> | undefined;
const fakeSupabase = {
  from(table: string) {
    assert(table === "investment_rules", "income distribution must persist to investment_rules");
    return {
      async upsert(payload: Record<string, unknown>, options: Record<string, unknown>) {
        upsertPayload = payload;
        upsertOptions = options;
        return { error: null };
      },
    };
  },
} as unknown as SupabaseClient;

saveIncomeDistribution(fakeSupabase, "00000000-0000-4000-8000-000000000001", example).then(() => {
  assert(
    upsertPayload?.user_id === "00000000-0000-4000-8000-000000000001" &&
      upsertPayload?.scope === INCOME_DISTRIBUTION_RULE_SCOPE &&
      Array.isArray((upsertPayload?.data as { items?: unknown[] })?.items) &&
      upsertOptions?.onConflict === "user_id,scope",
    "saveIncomeDistribution should upsert normalized items under the authenticated user and scope",
  );
  console.log("Income distribution regression tests passed");
});

const dashboardSource = readFileSync("src/components/libertad-dashboard.tsx", "utf8");
const reviewPanelSource = readFileSync(
  "src/components/libertad-dashboard/monthly-review-panel.tsx",
  "utf8",
);
const distributionPanelSource = readFileSync(
  "src/components/libertad-dashboard/income-distribution-panel.tsx",
  "utf8",
);
assert(
  dashboardSource.includes('POLICY_SUBSECTION_IDS = ["reglas", "distribucion"]') &&
    dashboardSource.includes('policySubsection === "distribucion"') &&
    dashboardSource.includes("<IncomeDistributionPanel") &&
    dashboardSource.includes("incomeDistribution={incomeDistribution}"),
  "Politica should expose the Distribucion subsection and pass buckets to MonthlyReviewPanel",
);
assert(
  reviewPanelSource.includes("Reparto objetivo") &&
    reviewPanelSource.includes('href="#politica-distribucion"') &&
    reviewPanelSource.includes("distributionPlan.hasBuckets") &&
    !reviewPanelSource.includes("income-distribution-panel"),
  "MonthlyReviewPanel should render Reparto objetivo when buckets exist without eagerly importing the editor panel",
);
assert(
  distributionPanelSource.includes("no crea gastos ni inversiones ni modifica tu") &&
    distributionPanelSource.includes("Agregar destino") &&
    distributionPanelSource.includes("Es inversión"),
  "IncomeDistributionPanel should state that the rule is informational and allow adding investment-tagged buckets",
);

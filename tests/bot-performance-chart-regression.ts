import { buildBotPerformanceChartModel } from "../src/components/libertad-dashboard/bot-performance-chart-model";
import type { BotOpera24hsHistoryMonth } from "../src/lib/finance";

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

function historyMonth(
  overrides: Partial<BotOpera24hsHistoryMonth> = {},
): BotOpera24hsHistoryMonth {
  return {
    month: "2026-07",
    contribution: 100,
    result: 50,
    operationalCapitalStart: 1_000,
    operationalCapitalEnd: 1_000,
    pendingContributionCapital: 100,
    pendingProfitCapital: 50,
    pendingCapital: 150,
    reinvestedAmount: 0,
    monthlyReturnPercent: 5,
    accumulatedReturnPercent: 4.5,
    ...overrides,
  };
}

const model = buildBotPerformanceChartModel([
  historyMonth({ month: "2026-06", result: -80, operationalCapitalEnd: 900 }),
  historyMonth({ month: "2026-07", result: 120, operationalCapitalEnd: 1_100 }),
]);

assert(model.hasData, "history should enable the performance chart");
assert(model.points.length === 2, "every history month should become a point");
assert(
  model.points[0]?.positiveResult === 0 &&
    model.points[0]?.negativeResult === -80,
  "negative results should use the negative bar series",
);
assert(
  model.points[1]?.positiveResult === 120 &&
    model.points[1]?.negativeResult === 0,
  "positive results should use the positive bar series",
);
assert(
  model.points[0]?.label === "jun 26" && model.points[1]?.label === "jul 26",
  "valid month keys should receive compact Spanish labels",
);
assert(
  model.points[1]?.operationalCapital === 1_100 &&
    model.points[1]?.contribution === 100,
  "the chart point should retain capital and contribution for the tooltip",
);

const invalid = buildBotPerformanceChartModel([
  historyMonth({
    month: "sin-fecha",
    result: Number.NaN,
    operationalCapitalEnd: Number.POSITIVE_INFINITY,
    contribution: -50,
  }),
]);

assert(
  invalid.points[0]?.label === "sin-fecha" &&
    invalid.points[0]?.positiveResult === 0 &&
    invalid.points[0]?.negativeResult === 0 &&
    invalid.points[0]?.operationalCapital === 0 &&
    invalid.points[0]?.contribution === 0,
  "invalid chart values should normalize without dropping the month",
);

const empty = buildBotPerformanceChartModel([]);

assert(
  empty.hasData === false && empty.points.length === 0,
  "empty history should produce an explicit empty state",
);

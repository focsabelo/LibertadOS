import type { BotOpera24hsHistoryMonth } from "@/lib/finance";

export type BotPerformanceChartPoint = {
  month: string;
  label: string;
  result: number;
  positiveResult: number;
  negativeResult: number;
  operationalCapital: number;
  contribution: number;
  monthlyReturnPercent: number;
};

export type BotPerformanceChartModel = {
  hasData: boolean;
  points: BotPerformanceChartPoint[];
};

const monthLabels = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
] as const;

function normalizedSigned(value: number) {
  return Number.isFinite(value) ? value : 0;
}

function normalizedPositive(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function compactMonthLabel(month: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(month);

  if (!match) {
    return month;
  }

  const monthIndex = Number(match[2]) - 1;
  const label = monthLabels[monthIndex];

  return label ? `${label} ${match[1].slice(-2)}` : month;
}

export function buildBotPerformanceChartModel(
  history: BotOpera24hsHistoryMonth[],
): BotPerformanceChartModel {
  const points = history.map((month) => {
    const result = normalizedSigned(month.result);

    return {
      month: month.month,
      label: compactMonthLabel(month.month),
      result,
      positiveResult: Math.max(0, result),
      negativeResult: Math.min(0, result),
      operationalCapital: normalizedPositive(month.operationalCapitalEnd),
      contribution: normalizedPositive(month.contribution),
      monthlyReturnPercent: normalizedSigned(month.monthlyReturnPercent),
    };
  });

  return {
    hasData: points.length > 0,
    points,
  };
}

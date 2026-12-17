import type { FinancialMarginAnalysis } from "@/lib/finance";

export type FinancialMarginAllocationState =
  | "empty"
  | "no_income"
  | "positive"
  | "balanced"
  | "deficit";

export type FinancialMarginAllocationSegment = {
  kind: "fixed" | "variable" | "debt" | "margin";
  label: string;
  amount: number;
  widthPercent: number;
  percentOfIncome?: number;
};

export type FinancialMarginAllocationModel = {
  state: FinancialMarginAllocationState;
  incomeSource: "confirmed" | "estimated" | "none";
  operatingIncome: number;
  totalOutflow: number;
  scaleAmount: number;
  incomeMarkerPercent: number;
  deficitAmount: number;
  deficitWidthPercent: number;
  segments: FinancialMarginAllocationSegment[];
};

function normalizedAmount(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

export function buildFinancialMarginAllocationModel(
  analysis: FinancialMarginAnalysis,
): FinancialMarginAllocationModel {
  const confirmedIncome = normalizedAmount(analysis.monthlyIncome);
  const estimatedIncome = normalizedAmount(analysis.estimatedMonthlyIncome);
  const operatingIncome =
    confirmedIncome > 0 ? confirmedIncome : estimatedIncome;
  const incomeSource =
    confirmedIncome > 0
      ? "confirmed"
      : estimatedIncome > 0
        ? "estimated"
        : "none";
  const outflows = [
    {
      kind: "fixed" as const,
      label: "Gastos fijos",
      amount: normalizedAmount(analysis.fixedMonthlyExpenses),
    },
    {
      kind: "variable" as const,
      label: "Gastos variables",
      amount: normalizedAmount(analysis.variableMonthlyExpenses),
    },
    {
      kind: "debt" as const,
      label: "Cuotas de deuda",
      amount: normalizedAmount(analysis.debtMonthlyPayments),
    },
  ];
  const totalOutflow = outflows.reduce(
    (total, segment) => total + segment.amount,
    0,
  );
  const positiveMargin = Math.max(0, operatingIncome - totalOutflow);
  const deficitAmount =
    operatingIncome > 0 ? Math.max(0, totalOutflow - operatingIncome) : 0;
  const scaleAmount = Math.max(operatingIncome, totalOutflow);
  const state: FinancialMarginAllocationState =
    operatingIncome <= 0 && totalOutflow <= 0
      ? "empty"
      : operatingIncome <= 0
        ? "no_income"
        : deficitAmount > 0
          ? "deficit"
          : positiveMargin > 0
            ? "positive"
            : "balanced";
  const segmentInputs = [
    ...outflows.filter((segment) => segment.amount > 0),
    ...(positiveMargin > 0
      ? [
          {
            kind: "margin" as const,
            label: "Disponible del mes",
            amount: positiveMargin,
          },
        ]
      : []),
  ];

  return {
    state,
    incomeSource,
    operatingIncome,
    totalOutflow,
    scaleAmount,
    incomeMarkerPercent:
      scaleAmount > 0 ? (operatingIncome / scaleAmount) * 100 : 0,
    deficitAmount,
    deficitWidthPercent:
      scaleAmount > 0 ? (deficitAmount / scaleAmount) * 100 : 0,
    segments: segmentInputs.map((segment) => ({
      ...segment,
      widthPercent:
        scaleAmount > 0 ? (segment.amount / scaleAmount) * 100 : 0,
      percentOfIncome:
        operatingIncome > 0
          ? (segment.amount / operatingIncome) * 100
          : undefined,
    })),
  };
}

import type {
  InvestmentPolicyCustomRule,
  PartialWithdrawalAnalysis,
  PartialWithdrawalInputs,
} from "./types";
import { clampPercent } from "./fire";
import { normalizePositiveNumber, roundToTwo } from "./utils";

export const PARTIAL_WITHDRAWAL_EVALUATION_MILESTONE = 500000;
export const EXTENDED_WEALTH_GOAL = 1000000;
export const DEFAULT_PARTIAL_WITHDRAWAL_PERCENT = 5;
export const DEFAULT_WORK_REINVESTMENT_PERCENT = 20;
export const PARTIAL_WITHDRAWAL_POLICY_RULE_ID = "retiro-parcial-500k";

export function analyzePartialWithdrawal(
  inputs: PartialWithdrawalInputs,
): PartialWithdrawalAnalysis {
  const netWorth = normalizePositiveNumber(inputs.netWorth);
  const withdrawalBase = normalizePositiveNumber(inputs.investedCapital);
  const monthlyWorkIncome = normalizePositiveNumber(inputs.monthlyWorkIncome);
  const annualWithdrawalPercent = clampPercent(
    inputs.annualWithdrawalPercent ?? DEFAULT_PARTIAL_WITHDRAWAL_PERCENT,
  );
  const workReinvestmentPercent = clampPercent(
    inputs.workReinvestmentPercent ?? DEFAULT_WORK_REINVESTMENT_PERCENT,
  );
  const annualWithdrawal = roundToTwo(
    (withdrawalBase * annualWithdrawalPercent) / 100,
  );
  const monthlyWorkReinvestment = roundToTwo(
    (monthlyWorkIncome * workReinvestmentPercent) / 100,
  );

  return {
    evaluationMilestone: PARTIAL_WITHDRAWAL_EVALUATION_MILESTONE,
    extendedWealthGoal: EXTENDED_WEALTH_GOAL,
    isEvaluationUnlocked:
      netWorth >= PARTIAL_WITHDRAWAL_EVALUATION_MILESTONE,
    distanceToEvaluationMilestone: roundToTwo(
      Math.max(0, PARTIAL_WITHDRAWAL_EVALUATION_MILESTONE - netWorth),
    ),
    withdrawalBase,
    annualWithdrawalPercent,
    annualWithdrawal,
    monthlyWithdrawal: roundToTwo(annualWithdrawal / 12),
    workReinvestmentPercent,
    monthlyWorkReinvestment,
    annualWorkReinvestment: roundToTwo(monthlyWorkReinvestment * 12),
    extendedGoalProgressPercent: roundToTwo(
      clampPercent((netWorth / EXTENDED_WEALTH_GOAL) * 100),
    ),
  };
}

export function upsertPartialWithdrawalPolicyRule(
  rules: InvestmentPolicyCustomRule[],
  settings: Pick<
    PartialWithdrawalInputs,
    "annualWithdrawalPercent" | "workReinvestmentPercent"
  >,
) {
  const annualWithdrawalPercent = clampPercent(
    settings.annualWithdrawalPercent ?? DEFAULT_PARTIAL_WITHDRAWAL_PERCENT,
  );
  const workReinvestmentPercent = clampPercent(
    settings.workReinvestmentPercent ?? DEFAULT_WORK_REINVESTMENT_PERCENT,
  );
  const withdrawalRule: InvestmentPolicyCustomRule = {
    id: PARTIAL_WITHDRAWAL_POLICY_RULE_ID,
    title: "Retiro parcial desde US$500K",
    content:
      `Al alcanzar US$500.000 de patrimonio, evaluar retirar ${formatPolicyPercent(annualWithdrawalPercent)}% anual del capital invertido ` +
      `y reinvertir ${formatPolicyPercent(workReinvestmentPercent)}% del ingreso laboral. Requiere revision manual y no crea movimientos automaticos.`,
  };
  const firstReservedRuleIndex = rules.findIndex((rule) =>
    isPartialWithdrawalPolicyRuleId(rule.id),
  );

  if (firstReservedRuleIndex === -1) {
    return [...rules, withdrawalRule];
  }

  const rulesWithoutReservedVariants = rules.filter(
    (rule) => !isPartialWithdrawalPolicyRuleId(rule.id),
  );
  const insertionIndex = Math.min(
    firstReservedRuleIndex,
    rulesWithoutReservedVariants.length,
  );

  return [
    ...rulesWithoutReservedVariants.slice(0, insertionIndex),
    withdrawalRule,
    ...rulesWithoutReservedVariants.slice(insertionIndex),
  ];
}

function isPartialWithdrawalPolicyRuleId(ruleId: string) {
  return (
    ruleId === PARTIAL_WITHDRAWAL_POLICY_RULE_ID ||
    new RegExp(`^${PARTIAL_WITHDRAWAL_POLICY_RULE_ID}-\\d+$`).test(ruleId)
  );
}

function formatPolicyPercent(value: number) {
  return Number(value.toFixed(2)).toString();
}

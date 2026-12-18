import {
  createMoney,
  usdAmountForCalculation,
  type Money,
} from "../money";
import { previousLocalMonthKey, toLocalMonthKey } from "../local-date";
import type { UsdConvertedAmount } from "./types";
import { normalizePositiveNumber } from "./utils";

// Keep the original rows available for review and editing, even when they
// cannot participate in the USD totals.
export function selectUsdDashboardData<
  T extends { money: Money; intent: string; ignored?: boolean; amount: number },
  F extends { active: boolean; currency: string; monthlyAmount: number },
>(transactions: T[], fixedExpenses: F[]) {
  const missingCurrencies = new Set<string>();
  const confirmedTransactions = transactions.filter((item) => {
    if (item.intent !== "real" || !isRealTransaction(item)) return false;
    if (item.money.conversionStatus !== "missing") return true;
    missingCurrencies.add(item.money.currency);
    return false;
  });
  const fixedMonthlyExpenses = fixedExpenses.filter((item) => {
    if (!item.active) return false;
    const money = createMoney({ amount: item.monthlyAmount, currency: item.currency });
    if (money.conversionStatus !== "missing") return true;
    missingCurrencies.add(money.currency);
    return false;
  });
  return { confirmedTransactions, fixedMonthlyExpenses, missingCurrencies: [...missingCurrencies] };
}

export function isRealTransaction(transaction: {
  amount: number;
  ignored?: boolean;
  intent?: string;
}) {
  return (
    !transaction.ignored &&
    (transaction.intent === undefined || transaction.intent === "real") &&
    Number.isFinite(transaction.amount) &&
    transaction.amount > 0
  );
}

export function transactionAmountForUsdAnalysis(transaction: {
  amount: number;
  currency?: string;
  money?: Money;
  usdConversion?: UsdConvertedAmount;
}) {
  return transactionValueForUsdAnalysis(transaction, transaction.amount);
}

export function transactionValueForUsdAnalysis(
  transaction: {
    amount?: number;
    currency?: string;
    money?: Money;
    usdConversion?: UsdConvertedAmount;
  },
  value: number,
) {
  if (
    transaction.money &&
    normalizePositiveNumber(transaction.amount ?? 0) ===
      normalizePositiveNumber(value)
  ) {
    return usdAmountForCalculation(transaction.money, "Transaction money");
  }

  return usdAmountForCalculation(
    createMoney({
      amount: value,
      currency: transaction.currency,
      usdConversion: transaction.usdConversion,
    }),
    "Transaction amount",
  );
}

export function previousMonth(monthKey: string) {
  return previousLocalMonthKey(monthKey);
}

export function toMonthKey(value: Date | string) {
  return toLocalMonthKey(value);
}

// First installment falls in the recorded month. A missing term is open-ended.
export function installmentActiveInMonth(
  transaction: { date?: string; debt?: { termMonths?: number } },
  monthKey: string,
) {
  const start = transaction.date && toMonthKey(transaction.date);
  if (!start) return true;
  const [year, month] = monthKey.split("-").map(Number);
  const [startYear, startMonth] = start.split("-").map(Number);
  const elapsed = (year - startYear) * 12 + month - startMonth;
  const term = transaction.debt?.termMonths;
  return elapsed >= 0 && (!term || term <= 0 || elapsed < term);
}

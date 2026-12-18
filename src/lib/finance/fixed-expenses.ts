import {
  createMoney,
  normalizeCurrencyCode,
  usdAmountForCalculation,
  type Money,
} from "../money";
import type {
  FinancialMarginFixedExpense,
  UsdConvertedAmount,
} from "./types";
import { transactionAmountForUsdAnalysis } from "./transactions";

export function fixedExpenseAmountForUsdAnalysis(
  expense: FinancialMarginFixedExpense,
  uyuPerUsdRate?: number,
) {
  const currency = normalizeCurrencyCode(expense.currency);

  return usdAmountForCalculation(
    createMoney({
      amount: expense.monthlyAmount,
      currency,
      fallbackRates:
        currency === "UYU" && uyuPerUsdRate
          ? { UYU: uyuPerUsdRate }
          : undefined,
    }),
    "Fixed monthly expense",
  );
}

export function recurringBillName(text?: string) {
  return normalizeMarginCategory(text)
    .match(/\b(alquiler|hipoteca|expensas|luz|agua|internet|electricidad|fibra)\b/)?.[1]
    ?.replace("electricidad", "luz").replace("fibra", "internet");
}

export function consumeMatchingFixedExpense({
  transaction,
  fixedExpenses,
  coveredFixedExpenseIndexes,
  uyuPerUsdRate,
}: {
  transaction: {
    sourceText?: string;
    amount: number;
    currency?: string;
    money?: Money;
    category?: string;
    usdConversion?: UsdConvertedAmount;
  };
  fixedExpenses: FinancialMarginFixedExpense[];
  coveredFixedExpenseIndexes: Set<number>;
  uyuPerUsdRate?: number;
}) {
  const transactionCategory = normalizeMarginCategory(transaction.category);
  const transactionAmount = transactionAmountForUsdAnalysis(transaction);
  const paidService = recurringBillName(transaction.sourceText);
  const currency = normalizeCurrencyCode(transaction.currency ?? transaction.money?.currency);
  const uniqueBill = paidService && fixedExpenses.filter((item) =>
    item.active !== false && recurringBillName(item.name) === paidService &&
    normalizeCurrencyCode(item.currency) === currency,
  ).length === 1;

  for (const [index, expense] of fixedExpenses.entries()) {
    if (expense.active === false || coveredFixedExpenseIndexes.has(index)) {
      continue;
    }

    const fixedService = recurringBillName(expense.name);
    if (paidService && fixedService && paidService !== fixedService) continue;
    // Older notes classified electricity and water under vivienda.
    const sameService = paidService && paidService === fixedService;
    if (!sameService && normalizeMarginCategory(expense.category) !== transactionCategory) {
      continue;
    }

    const sameCurrency = currency === normalizeCurrencyCode(expense.currency);
    const matchesOriginalAmount = sameCurrency &&
      Math.abs(expense.monthlyAmount - transaction.amount) <= 0.01;
    const matchesUsdAmount = Math.abs(
      fixedExpenseAmountForUsdAnalysis(expense, uyuPerUsdRate) - transactionAmount,
    ) <= 0.01;

    // Only let a price change replace an unambiguous, explicitly named bill.
    const revisedBill = uniqueBill && sameService && sameCurrency &&
      normalizeMarginCategory(expense.name) === paidService;
    if (!matchesOriginalAmount && !matchesUsdAmount && !revisedBill) {
      continue;
    }

    coveredFixedExpenseIndexes.add(index);
    return true;
  }

  return false;
}

export function isEssentialMarginCategory(category?: string) {
  return [
    "vivienda",
    "transporte",
    "comida",
    "servicios",
    "salud",
    "seguros",
    "impuestos",
  ].includes(normalizeMarginCategory(category));
}

export function sumFixedExpensesByEssentialCategory(
  fixedExpenses: FinancialMarginFixedExpense[],
  uyuPerUsdRate?: number,
) {
  return fixedExpenses.reduce((total, expense) => {
    if (
      expense.active === false ||
      !isEssentialMarginCategory(expense.category)
    ) {
      return total;
    }

    return total + fixedExpenseAmountForUsdAnalysis(expense, uyuPerUsdRate);
  }, 0);
}

export function normalizeMarginCategory(category?: string) {
  return (category ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_-]+/g, " ")
    .trim();
}

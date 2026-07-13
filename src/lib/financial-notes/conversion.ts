import { freedomNumber, type DebtAnalysis } from "../finance";
import { createMoney, type Money } from "../money";
import { hasAny } from "./parser-text";
import type {
  DailyUsdQuote,
  FinancialType,
  TransactionIntent,
  UsdConversion,
} from "./types";

export function normalizeCurrencyCode(currency?: string) {
  const normalized = (currency ?? "USD").trim().toUpperCase();

  return ["USD", "UYU", "ARS", "EUR"].includes(normalized) ? normalized : "USD";
}

export function buildUsdConversion({
  amount,
  currency,
  quote,
}: {
  amount: number;
  currency: string;
  quote?: DailyUsdQuote;
}): UsdConversion | undefined {
  const rate = quote?.uyuPerUsd ?? 0;

  if (
    normalizeCurrencyCode(currency) !== "UYU" ||
    amount <= 0 ||
    !Number.isFinite(rate) ||
    rate <= 0 ||
    !quote?.date ||
    !quote.source
  ) {
    return undefined;
  }

  return {
    originalAmount: amount,
    originalCurrency: "UYU",
    convertedAmount: roundMoney(amount / rate),
    convertedCurrency: "USD",
    rate,
    date: quote.date,
    source: quote.source,
  };
}

export function quoteFromConversion(
  conversion?: UsdConversion,
): DailyUsdQuote | undefined {
  if (!conversion) {
    return undefined;
  }

  return {
    uyuPerUsd: conversion.rate,
    date: conversion.date,
    source: conversion.source,
  };
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

export function calculateFreedomImpact({
  amount,
  type,
  intent,
  recurring,
  normalizedText,
  debt,
}: {
  amount: number;
  type: FinancialType;
  intent: TransactionIntent;
  recurring: boolean;
  normalizedText: string;
  debt?: DebtAnalysis;
}) {
  if (
    amount <= 0 ||
    intent === "negado" ||
    !shouldShowFireImpact({ type, normalizedText })
  ) {
    return 0;
  }

  if (type === "deuda" && debt?.monthlyMarginImpact) {
    return freedomNumber(debt.monthlyMarginImpact);
  }

  return freedomNumber(recurring ? amount : amount / 12);
}

export function calculateFreedomImpactUsd({
  amount,
  currency,
  type,
  intent,
  recurring,
  normalizedText,
  debt,
  money,
  usdConversion,
}: {
  amount: number;
  currency: string;
  type: FinancialType;
  intent: TransactionIntent;
  recurring: boolean;
  normalizedText: string;
  debt?: DebtAnalysis;
  money: Money;
  usdConversion?: UsdConversion;
}) {
  if (
    amount <= 0 ||
    intent === "negado" ||
    !shouldShowFireImpact({ type, normalizedText })
  ) {
    return 0;
  }

  if (type === "deuda" && debt?.monthlyMarginImpact) {
    return freedomNumber(
      usdAmountFromValue({
        amount: debt.monthlyMarginImpact,
        currency,
        usdConversion,
      }),
    );
  }

  const usdAmount = money.conversionStatus === "missing" ? 0 : money.usdAmount;

  return freedomNumber(recurring ? usdAmount : usdAmount / 12);
}

function usdAmountFromValue({
  amount,
  currency,
  usdConversion,
}: {
  amount: number;
  currency: string;
  usdConversion?: UsdConversion;
}) {
  const money = createMoney({
    amount,
    currency,
    usdConversion,
  });

  return money.conversionStatus === "missing" ? 0 : money.usdAmount;
}

function shouldShowFireImpact({
  type,
  normalizedText,
}: {
  type: FinancialType;
  normalizedText: string;
}) {
  if (type === "gasto" || type === "deuda") {
    return true;
  }

  return (
    type === "decision" &&
    hasAny(normalizedText, [
      "compr",
      "gastar",
      "pagar",
      "financ",
      "cuota",
      "cambiar el auto",
      "cambiar la moto",
    ])
  );
}

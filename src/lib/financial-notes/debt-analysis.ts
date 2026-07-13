import {
  calculateDebtTotals,
  type DebtAnalysis,
  type DebtCertainty,
  type DebtKind,
  type DebtRisk,
  type DebtUse,
} from "../finance";
import { hasAny, normalize, parseAmount } from "./parser-text";
import type { FinancialType, TransactionIntent } from "./types";

export function shouldTreatDebtAsPotential(
  text: string,
  type: FinancialType,
  intent: TransactionIntent,
) {
  return (
    type === "deuda" &&
    intent === "real" &&
    hasAny(text, ["cuotas"]) &&
    !hasRealDebtVerb(text) &&
    !hasAny(text, ["hipoteca", "cuota del auto", "cuota de auto", "cuota auto"])
  );
}

export function buildDebtAnalysis({
  amount,
  category,
  type,
  recurring,
  intent,
  normalizedText,
}: {
  amount: number;
  category: string;
  type: FinancialType;
  recurring: boolean;
  intent: TransactionIntent;
  normalizedText: string;
}): DebtAnalysis | undefined {
  if (type !== "deuda") {
    return undefined;
  }

  const kind = detectDebtKind(normalizedText, category);
  const termMonths = detectDebtTermMonths(normalizedText);
  const installmentAmount = detectDebtInstallmentAmount(
    normalizedText,
    amount,
    kind,
    recurring,
  );
  const principal =
    shouldTreatAmountAsDebtPrincipal(normalizedText, kind, installmentAmount)
      ? amount
      : undefined;
  const annualRate = detectDebtAnnualRate(normalizedText);
  const totals = calculateDebtTotals({
    principal,
    installmentAmount,
    termMonths,
    annualRate,
  });
  const missingFields = debtMissingFields({
    kind,
    principal,
    installmentAmount: totals.installmentAmount,
    termMonths,
    annualRate,
  });
  const certainty = debtCertainty({
    missingFields,
    monthlyMarginImpact: totals.monthlyMarginImpact,
    termMonths,
  });
  const signals = debtSignals({
    kind,
    intent,
    monthlyMarginImpact: totals.monthlyMarginImpact,
    missingFields,
  });

  return {
    kind,
    principal,
    installmentAmount:
      totals.installmentAmount > 0 ? totals.installmentAmount : undefined,
    termMonths: termMonths || undefined,
    annualRate,
    effectiveAnnualRate:
      totals.effectiveAnnualRate && totals.effectiveAnnualRate > 0
        ? totals.effectiveAnnualRate
        : undefined,
    totalCost: totals.totalCost,
    totalInterest: totals.totalInterest,
    annualCost: totals.annualCost,
    monthlyMarginImpact: totals.monthlyMarginImpact,
    fireImpact: totals.fireImpact,
    salaryDependencyIncrease: totals.salaryDependencyIncrease,
    use: detectDebtUse(normalizedText, kind),
    risk: debtRisk({ kind, missingFields, normalizedText }),
    certainty,
    signals,
    missingFields,
  };
}

function debtCertainty({
  missingFields,
  monthlyMarginImpact,
  termMonths,
}: {
  missingFields: string[];
  monthlyMarginImpact: number;
  termMonths: number;
}): DebtCertainty {
  if (missingFields.length === 0) {
    return "completa";
  }

  if (monthlyMarginImpact > 0 && termMonths > 0) {
    return "parcial";
  }

  return "insuficiente";
}

function detectDebtKind(text: string, category: string): DebtKind {
  if (hasAny(text, ["minimo", "pago minimo", "solo el minimo"])) {
    return "pago_minimo";
  }

  if (hasAny(text, ["hipoteca"])) {
    return "hipoteca";
  }

  if (
    category === "auto" ||
    (hasAny(text, ["auto", "coche", "vehiculo", "moto"]) &&
      hasAny(text, ["cuota", "prestamo", "financ"]))
  ) {
    return "auto";
  }

  if (detectInstallments(text) > 0 || hasAny(text, ["cuotas"])) {
    return "compra_cuotas";
  }

  if (hasAny(text, ["prestamo"])) {
    return "prestamo";
  }

  if (hasAny(text, ["financie", "financiar", "financiado", "financiacion"])) {
    return "financiacion";
  }

  if (hasAny(text, ["debo", "deuda"])) {
    return "deuda_informal";
  }

  if (hasAny(text, ["tarjeta", "tarjeta de credito", "visa", "mastercard"])) {
    return hasAny(text, ["compre", "gaste", "pague"])
      ? "gasto_tarjeta"
      : "tarjeta";
  }

  return "deuda_informal";
}

function detectDebtUse(text: string, kind: DebtKind): DebtUse {
  if (
    hasAny(text, [
      "herramienta",
      "trabajo",
      "negocio",
      "productivo",
      "inversion",
      "invertir",
    ])
  ) {
    return "herramienta";
  }

  if (
    kind === "compra_cuotas" ||
    kind === "gasto_tarjeta" ||
    kind === "pago_minimo" ||
    kind === "auto"
  ) {
    return "consumo";
  }

  return "desconocida";
}

function debtRisk({
  kind,
  missingFields,
  normalizedText,
}: {
  kind: DebtKind;
  missingFields: string[];
  normalizedText: string;
}): DebtRisk {
  if (kind === "pago_minimo") {
    return "alto";
  }

  if (hasAny(normalizedText, ["peligrosa", "me ahoga", "no llego", "atrasado"])) {
    return "alto";
  }

  if (missingFields.includes("cuota mensual")) {
    return "sin_datos";
  }

  return kind === "compra_cuotas" || kind === "financiacion" ? "medio" : "bajo";
}

function debtMissingFields({
  kind,
  principal,
  installmentAmount,
  termMonths,
  annualRate,
}: {
  kind: DebtKind;
  principal?: number;
  installmentAmount: number;
  termMonths: number;
  annualRate?: number;
}) {
  const fields: string[] = [];

  if (!principal && kind === "compra_cuotas" && installmentAmount > 0) {
    fields.push("capital original");
  }

  if (!installmentAmount && kind !== "deuda_informal") {
    fields.push("cuota mensual");
  }

  if (
    !termMonths &&
    !["hipoteca", "auto", "pago_minimo", "gasto_tarjeta", "deuda_informal"].includes(
      kind,
    )
  ) {
    fields.push("plazo");
  }

  if (!annualRate) {
    fields.push("tasa anual");
  }

  return fields;
}

function debtSignals({
  kind,
  intent,
  monthlyMarginImpact,
  missingFields,
}: {
  kind: DebtKind;
  intent: TransactionIntent;
  monthlyMarginImpact: number;
  missingFields: string[];
}) {
  const signals: string[] = [];

  if (kind === "pago_minimo") {
    signals.push("Pago minimo de tarjeta detectado.");
  }

  if (monthlyMarginImpact <= 0 && missingFields.includes("cuota mensual")) {
    signals.push("Faltan cuota, plazo o tasa para estimar presion mensual.");
  }

  if (intent !== "real") {
    signals.push("Analisis potencial: no entra al dashboard sin confirmacion real.");
  }

  return signals;
}

function shouldTreatAmountAsDebtPrincipal(
  text: string,
  kind: DebtKind,
  installmentAmount: number,
) {
  if (kind === "compra_cuotas") {
    return installmentAmount <= 0;
  }

  if (kind === "auto") {
    return installmentAmount <= 0 || hasAny(text, ["debo"]);
  }

  return !["hipoteca", "pago_minimo"].includes(kind) || hasAny(text, ["debo"]);
}

function detectDebtInstallmentAmount(
  text: string,
  amount: number,
  kind: DebtKind,
  recurring: boolean,
) {
  const installmentAmount = detectInstallmentAmount(text);

  if (installmentAmount > 0) {
    return installmentAmount;
  }

  if (
    kind === "hipoteca" ||
    kind === "pago_minimo" ||
    (kind === "auto" && hasAny(text, ["cuota", "mensual", "por mes", "cada mes"])) ||
    (recurring && hasAny(text, ["cuota", "mensual", "por mes", "cada mes"]))
  ) {
    return amount;
  }

  return 0;
}

function detectDebtTermMonths(text: string) {
  return detectInstallments(text) || detectMonths(text);
}

function detectDebtAnnualRate(text: string) {
  const match = text.match(
    /(?:tae|tasa|interes|interes anual|tea)\s*(?:de|del|a)?\s*(\d+(?:[.,]\d+)?)\s*%/,
  );

  return match ? parseAmount(match[1]) : undefined;
}

function hasRealDebtVerb(text: string) {
  return hasAny(text, [
    "compre",
    "gaste",
    "saque",
    "financie",
    "debo",
    "tengo",
    "pague",
    "pedi",
    "tome",
    "contrate",
  ]);
}

export function detectInstallments(text: string) {
  const match = normalize(text).match(/(?:en|a)?\s*(\d{1,3})\s*cuotas?/);

  return match ? parseAmount(match[1]) : 0;
}

function detectMonths(text: string) {
  const match = normalize(text).match(/(?:a|en|por)?\s*(\d{1,3})\s*meses?/);

  return match ? parseAmount(match[1]) : 0;
}

export function detectInstallmentAmount(text: string) {
  const match = normalize(text).match(
    /cuotas?\s*(?:de|x|por)?\s*(?:us\$|usd|uyu|\$)?\s*(\d+(?:[.,]\d+)?)/,
  );

  return match ? parseAmount(match[1]) : 0;
}

import { hasAny, normalize } from "./parser-text";
import { isNoteInvestmentDestination } from "../investment-destinations";
import type {
  DetectedFinancialItem,
  FinancialFolder,
} from "./types";

export function deriveNoteTitle(body: string) {
  const firstLine = body.trim().split(/\n/)[0]?.trim();

  if (!firstLine) {
    return "Nueva captura";
  }

  return firstLine.length > 42 ? `${firstLine.slice(0, 39)}...` : firstLine;
}

export function inferFolderFromAnalysis(
  analysis: DetectedFinancialItem[],
): FinancialFolder {
  if (analysis.some((item) => item.antiErrorReview?.riskLevel === "alto")) {
    return "Errores financieros";
  }

  if (analysis.some((item) => item.impulse)) {
    return "Errores financieros";
  }

  if (
    analysis.some(
      (item) => item.type === "deuda" || item.antiErrorReview?.applies,
    )
  ) {
    return "Compras grandes";
  }

  if (analysis.some((item) => item.type === "ingreso")) {
    return "Ingresos";
  }

  if (analysis.some((item) => item.type === "gasto")) {
    return "Gastos";
  }

  return "Captura rapida";
}

export function isConfirmable(
  item: DetectedFinancialItem,
  options: { investmentDestinationIds?: readonly string[] } | number = {},
) {
  const investmentDestinationIds =
    typeof options === "number" ? undefined : options.investmentDestinationIds;
  const confirmableType =
    item.type === "gasto" ||
    isConfirmableExtraIncome(item) ||
    (item.type === "inversion" &&
      isNoteInvestmentDestination(
        item.category,
        investmentDestinationIds,
      ));

  return (
    item.intent === "real" &&
    item.money.conversionStatus !== "missing" &&
    Number.isFinite(item.amount) &&
    confirmableType &&
    item.amount > 0 &&
    !item.ignored
  );
}

function isConfirmableExtraIncome(item: DetectedFinancialItem) {
  if (item.type !== "ingreso") {
    return false;
  }

  if (item.incomeIncrease) {
    return true;
  }

  const normalizedText = normalize(item.sourceText);

  if (
    hasAny(normalizedText, ["cobre"]) &&
    !hasAny(normalizedText, ["sueldo", "salario"])
  ) {
    return true;
  }

  return hasAny(normalizedText, [
    "ingreso extra",
    "extra",
    "adicional",
    "bono",
    "bonus",
    "comision",
    "freelance",
    "freela",
    "cliente",
    "proyecto",
    "reintegro",
    "devolucion",
    "venta",
    "aguinaldo",
    "gane",
  ]);
}

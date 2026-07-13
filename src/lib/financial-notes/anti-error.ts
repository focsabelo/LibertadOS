import type { DebtAnalysis } from "../finance";
import { hasAny } from "./parser-text";
import type {
  AntiErrorAction,
  AntiErrorReview,
  AntiErrorRiskLevel,
  FinancialType,
  TransactionIntent,
} from "./types";

const antiErrorChecklist = [
  "Esto aumenta mi patrimonio o mi ego?",
  "Lo puedo pagar sin deuda?",
  "Cual es el costo real mensual y anual?",
  "Estoy comprando por ansiedad, comparacion, FOMO o estatus?",
  "Que pasa si invierto este dinero?",
  "Esto me acerca o me aleja de mi numero de libertad financiera?",
  "Conviene esperar 48 horas antes de decidir?",
];

type AntiErrorSignal = {
  label: string;
  enemy: string;
  weight: number;
  emotional?: boolean;
  debt?: boolean;
};

export function buildAntiErrorReview({
  amount,
  currency,
  category,
  type,
  recurring,
  intent,
  normalizedText,
  freedomImpact,
  debt,
}: {
  amount: number;
  currency: string;
  category: string;
  type: FinancialType;
  recurring: boolean;
  intent: TransactionIntent;
  normalizedText: string;
  freedomImpact: number;
  debt?: DebtAnalysis;
}): AntiErrorReview | undefined {
  const signals = detectAntiErrorSignals({
    amount,
    currency,
    category,
    type,
    text: normalizedText,
    intent,
  });

  if (signals.length === 0) {
    return undefined;
  }

  const monthlyCost =
    debt?.monthlyMarginImpact !== undefined
      ? debt.monthlyMarginImpact
      : recurring
        ? amount
        : amount / 12;
  const annualCost =
    debt?.annualCost !== undefined
      ? debt.annualCost
      : recurring
        ? amount * 12
        : amount;
  const score = signals.reduce((total, signal) => total + signal.weight, 0);
  const hasDebtSignal = signals.some((signal) => signal.debt);
  const emotionalCount = signals.filter((signal) => signal.emotional).length;
  const riskLevel: AntiErrorRiskLevel =
    score >= 6 || (hasDebtSignal && emotionalCount > 0)
      ? "alto"
      : score >= 3
        ? "medio"
        : "bajo";
  const detectedEnemies = Array.from(
    new Set(signals.map((signal) => signal.enemy)),
  );
  const confirmableBlockReason =
    intent === "intencion"
      ? "Es una compra futura o intencion. No se guarda como gasto real."
      : intent === "pensado"
        ? "Es una idea o decision en evaluacion. No se guarda como movimiento real."
        : intent === "negado"
          ? "La nota dice que no ocurrio. No se guarda como movimiento real."
          : undefined;
  const suggestedAction = antiErrorSuggestedAction({
    intent,
    riskLevel,
    hasDebtSignal,
    emotionalCount,
  });

  return {
    applies: true,
    riskLevel,
    detectedEnemies,
    signals: signals.map((signal) => signal.label),
    checklist: antiErrorChecklist,
    monthlyCost,
    annualCost,
    fireImpact: freedomImpact,
    investmentAlternative: amount,
    suggestedAction,
    recommendation:
      emotionalCount >= 2 || hasDebtSignal || riskLevel === "alto"
        ? "esperar 48 horas antes de decidir o confirmar"
        : undefined,
    confirmableBlockReason,
  };
}

function antiErrorSuggestedAction({
  intent,
  riskLevel,
  hasDebtSignal,
  emotionalCount,
}: {
  intent: TransactionIntent;
  riskLevel: AntiErrorRiskLevel;
  hasDebtSignal: boolean;
  emotionalCount: number;
}): AntiErrorAction {
  if (intent === "negado") {
    return "descartar";
  }

  if (intent !== "real") {
    return riskLevel === "bajo" && !hasDebtSignal
      ? "convertir_en_plan"
      : "esperar";
  }

  if (hasDebtSignal) {
    return "revisar";
  }

  if (riskLevel === "alto" || emotionalCount >= 2) {
    return "esperar";
  }

  return "confirmar";
}

export function detectAntiErrorSignals({
  amount,
  currency,
  category,
  type,
  text,
  intent,
}: {
  amount: number;
  currency: string;
  category: string;
  type: FinancialType;
  text: string;
  intent: TransactionIntent;
}) {
  const signals: AntiErrorSignal[] = [];
  const bigPurchaseThreshold = currency === "UYU" ? 40000 : 1000;
  const sensitiveCategoryLabels: Record<string, string> = {
    auto: "auto",
    tecnologia: "celular o tecnologia cara",
    ropa: "ropa cara",
    viaje: "viaje",
    salida: "salida cara",
  };
  const sensitiveCategory = sensitiveCategoryLabels[category];
  const purchaseLikeType =
    type === "gasto" || type === "deuda" || type === "decision";

  if (
    purchaseLikeType &&
    (amount >= bigPurchaseThreshold ||
      hasAny(text, ["compra grande", "compra importante"]))
  ) {
    signals.push({
      label: "Compra grande",
      enemy: "compra grande",
      weight: amount >= bigPurchaseThreshold ? 2 : 1,
    });
  }

  if (purchaseLikeType && sensitiveCategory) {
    signals.push({
      label: "Categoria sensible: " + sensitiveCategory,
      enemy: sensitiveCategory,
      weight: category === "auto" ? 2 : 1,
    });
  }

  if (
    type === "deuda" ||
    hasAny(text, ["deuda", "prestamo", "credito", "financiar"])
  ) {
    signals.push({
      label: "Deuda o credito detectado",
      enemy: "deuda",
      weight: 3,
      debt: true,
    });
  }

  if (
    hasAny(text, [
      "cuota",
      "cuotas",
      "financie",
      "financiado",
      "financiacion",
      "financiada",
      "financiar",
      "compre en cuotas",
    ])
  ) {
    signals.push({
      label: "Cuotas o financiacion",
      enemy: "financiacion",
      weight: 3,
      debt: true,
    });
  }

  if (hasAny(text, ["tarjeta", "tarjeta de credito", "visa", "mastercard"])) {
    signals.push({
      label: "Tarjeta de credito",
      enemy: "tarjeta de credito",
      weight: 2,
      debt: true,
    });
  }

  if (
    hasAny(text, [
      "me lo merezco",
      "me merezco",
      "porque me lo gane",
      "me lo gane",
      "me quiero premiar",
    ])
  ) {
    signals.push({
      label: "Narrativa de merecimiento",
      enemy: "me lo merezco",
      weight: 2,
      emotional: true,
    });
  }

  if (
    hasAny(text, [
      "comparacion",
      "todos tienen",
      "todos lo tienen",
      "todos van",
      "como otros",
      "como mi amigo",
      "como mis amigos",
      "para no quedarme atras",
      "los demas",
    ])
  ) {
    signals.push({
      label: "Comparacion con otros",
      enemy: "comparacion",
      weight: 2,
      emotional: true,
    });
  }

  if (
    hasAny(text, [
      "estatus",
      "status",
      "aparentar",
      "marca",
      "lujo",
      "premium",
      "imagen",
    ])
  ) {
    signals.push({
      label: "Estatus o imagen",
      enemy: "estatus",
      weight: 2,
      emotional: true,
    });
  }

  if (
    hasAny(text, [
      "ansiedad",
      "ansioso",
      "aburrimiento",
      "aburrido",
      "triste",
      "estres",
      "estresado",
      "enojo",
      "consumo emocional",
      "para sentirme mejor",
    ])
  ) {
    signals.push({
      label: "Consumo emocional",
      enemy: "ansiedad o aburrimiento",
      weight: 2,
      emotional: true,
    });
  }

  if (
    hasAny(text, [
      "fomo",
      "oportunidad unica",
      "se acaba",
      "ultima oportunidad",
      "oferta limitada",
      "black friday",
      "descuento solo hoy",
      "solo por hoy",
    ])
  ) {
    signals.push({
      label: "FOMO o urgencia artificial",
      enemy: "FOMO",
      weight: 2,
      emotional: true,
    });
  }

  if (
    hasAny(text, [
      "impulso",
      "impulsivo",
      "capricho",
      "antojo",
      "me tienta",
      "calentura",
    ])
  ) {
    signals.push({
      label: "Impulso o capricho",
      enemy: "impulso",
      weight: 2,
      emotional: true,
    });
  }

  if (
    intent !== "real" &&
    hasAny(text, ["compr", "gastar", "financ", "cuota", "cambiar", "deberia", "conviene"])
  ) {
    signals.push({
      label: "Decision todavia no ejecutada",
      enemy: "decision no confirmada",
      weight: 1,
    });
  }

  return signals;
}

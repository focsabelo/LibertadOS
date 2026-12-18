import {
  type DebtAnalysis,
} from "./finance";
import { addLocalDays, toLocalDateKey } from "./local-date";
import { createMoney } from "./money";
import {
  buildUsdConversion,
  calculateFreedomImpact,
  calculateFreedomImpactUsd,
  normalizeCurrencyCode,
  quoteFromConversion,
} from "./financial-notes/conversion";
import { hasAny, normalize, parseAmount } from "./financial-notes/parser-text";
import {
  buildDebtAnalysis,
  detectInstallmentAmount,
  detectInstallments,
  shouldTreatDebtAsPotential,
} from "./financial-notes/debt-analysis";
import {
  buildAntiErrorReview,
  detectAntiErrorSignals,
} from "./financial-notes/anti-error";
import type {
  AnalyzeFinancialNoteOptions,
  DailyUsdQuote,
  DetectedFinancialItem,
  FinancialType,
  ParserConfidence,
  TransactionIntent,
} from "./financial-notes/types";

export * from "./financial-notes/note-model";
export * from "./financial-notes/note-analysis";
export type * from "./financial-notes/types";

const localizedAmountPattern =
  /(?:US\$|USD|UYU|\$)?\s*(\d+(?:[.,]\d{3})*(?:[.,]\d+)?|\d+(?:[.,]\d+)?)\s*(?!%)(?:USD|UYU|pesos?|dolares?|dólares?)?/gi;

export function analyzeFinancialNote(
  text: string,
  today = new Date(),
  options: AnalyzeFinancialNoteOptions = {},
) {
  const normalizedText = normalize(text);
  const incomeBase = detectIncomeBase(normalizedText);
  const items: DetectedFinancialItem[] = [];
  let previousIntent: TransactionIntent = "real";
  let date = toLocalDateKey(today);
  let currency = normalizeCurrencyCode(options.defaultCurrency);

  const segments = splitSegments(text);

  for (const [segmentIndex, segment] of segments.entries()) {
    const previousSegment = segments[segmentIndex - 1] ?? "";
    const nextSegment = segments[segmentIndex + 1] ?? "";
    const segmentContext = shouldCarryNextSegmentIntent(segment, nextSegment)
      ? `${segment} ${nextSegment}`
      : segment;
    const normalizedSegmentContext = normalize(segmentContext);
    const continuation = /^(?:(?:usd|uyu|ars|eur|us\$|\$|€)\s*)?\d/.test(normalizedSegmentContext);
    const ownIntent = detectIntent(normalizedSegmentContext);
    if (!continuation || ownIntent !== "real") previousIntent = ownIntent;
    if (!continuation || /\b(?:hoy|ayer)\b/.test(normalizedSegmentContext) || segment.match(calendarDatePattern)) {
      date = detectDate(normalizedSegmentContext, today);
    }
    currency = detectCurrency(segment, continuation ? currency : options.defaultCurrency);
    // Keep offsets aligned with sourceText for contextual checks.
    const mask = (value: string) => " ".repeat(value.length);
    const monetaryText = segment
      .replace(calendarDatePattern, mask)
      .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b|\d+(?:[.,]\d+)?\s*%/g, mask);
    const amountMatches = Array.from(monetaryText.matchAll(localizedAmountPattern));

    for (const [matchIndex, match] of amountMatches.entries()) {
      if (shouldIgnoreNumberMatch(segment, match)) {
        continue;
      }

      const amount = parseAmount(match[1]);

      if (amount <= 0) {
        continue;
      }

      items.push(
        buildItem({
          id: `det-${items.length + 1}`,
          amount,
          currency,
          inheritedIntent: previousIntent,
          dailyUsdQuote: options.dailyUsdQuote,
          date,
          text: segment.trim(),
          normalizedText: normalizedSegmentContext,
          indexHint: matchIndex,
        }),
      );
    }

    if (
      !shouldCarryNextSegmentIntent(previousSegment, segment) &&
      !items.some((item) => item.sourceText === segment.trim()) &&
      shouldCreateAmountlessDecision(normalizedSegmentContext)
    ) {
      items.push(
        buildItem({
          id: `det-${items.length + 1}`,
          amount: 0,
          currency,
          dailyUsdQuote: options.dailyUsdQuote,
          date,
          text: segment.trim(),
          normalizedText: normalizedSegmentContext,
          indexHint: items.length,
        }),
      );
    }

    const percentMatches = Array.from(
      segment.matchAll(/(\d+(?:[.,]\d+)?)\s*%\s*(?:para|a|en)?\s*([a-záéíóúñ\s]*)/gi),
    );

    for (const match of percentMatches) {
      if (!incomeBase) {
        continue;
      }

      const percentage = parseAmount(match[1]);
      const categoryHint = normalize(match[2] || segment);
      const amount = (incomeBase * percentage) / 100;

      items.push(
        buildItem({
          id: `det-${items.length + 1}`,
          amount,
          currency,
          inheritedIntent: previousIntent,
          dailyUsdQuote: options.dailyUsdQuote,
          date,
          text: segment.trim(),
          normalizedText: `${normalizedSegmentContext} ${categoryHint}`,
          indexHint: items.length,
        }),
      );
    }
  }

  return mergeDuplicatedIncome(items);
}

export function recalculateDetectedFinancialItem(
  item: DetectedFinancialItem,
  options: { dailyUsdQuote?: DailyUsdQuote } = {},
) {
  const normalizedText = normalize(item.sourceText);
  const impulse = item.impulse;
  const debt = buildDebtAnalysis({
    amount: item.amount,
    category: item.category,
    type: item.type,
    recurring: item.recurring,
    intent: item.intent,
    normalizedText,
  });
  const freedomImpact = calculateFreedomImpact({
    amount: item.amount,
    type: item.type,
    intent: item.intent,
    recurring: item.recurring,
    normalizedText,
    debt,
  });
  const usdConversion = buildUsdConversion({
    amount: item.amount,
    currency: item.currency,
    quote: options.dailyUsdQuote ?? quoteFromConversion(item.usdConversion),
  });
  const money = createMoney({
    amount: item.amount,
    currency: item.currency,
    usdConversion,
  });
  const freedomImpactUsd = calculateFreedomImpactUsd({
    amount: item.amount,
    currency: item.currency,
    type: item.type,
    intent: item.intent,
    recurring: item.recurring,
    normalizedText,
    debt,
    money,
    usdConversion,
  });

  return {
    ...item,
    impulse,
    debt,
    confidence: detectParserConfidence({
      amount: item.amount,
      category: item.category,
      debt,
      intent: item.intent,
      type: item.type,
    }),
    money,
    freedomImpact,
    freedomImpactUsd,
    usdConversion,
    antiErrorReview: buildAntiErrorReview({
      amount: item.amount,
      currency: item.currency,
      category: item.category,
      type: item.type,
      recurring: item.recurring,
      intent: item.intent,
      normalizedText,
      freedomImpact,
      debt,
    }),
  };
}

function buildItem({
  inheritedIntent,
  id,
  amount,
  currency,
  dailyUsdQuote,
  date,
  text,
  normalizedText,
  indexHint,
}: {
  inheritedIntent?: TransactionIntent;
  id: string;
  amount: number;
  currency: string;
  dailyUsdQuote?: DailyUsdQuote;
  date: string;
  text: string;
  normalizedText: string;
  indexHint: number;
}): DetectedFinancialItem {
  const installments = detectInstallments(normalizedText);
  const installmentAmount = detectInstallmentAmount(text);
  const effectiveAmount =
    installments > 0 && installmentAmount > 0 && amount === installmentAmount
      ? installmentAmount * installments
      : amount;
  let type = detectType(normalizedText);
  const category = detectCategory(normalizedText, type, indexHint);

  if (
    [
      "inversion",
      "etf_usa",
      "etf_europa",
      "emergentes",
      "oro",
      "cripto",
      "bienes_raices",
      "bot_especulacion",
    ].includes(category)
  ) {
    type = "inversion";
  }

  if (
    effectiveAmount === 0 &&
    type !== "deuda" &&
    shouldCreateAmountlessDecision(normalizedText)
  ) {
    type = "decision";
  }

  const recurring = detectRecurring(normalizedText, category);
  const impulse = detectImpulse(normalizedText, category, effectiveAmount, type);
  const coreExpense = ["vivienda", "transporte", "comida"].includes(category);
  const incomeIncrease = type === "ingreso" && detectIncomeIncrease(normalizedText);
  const detectedIntent = inheritedIntent ?? detectIntent(normalizedText);
  const intent =
    effectiveAmount === 0 && detectedIntent === "real"
      ? "pensado"
      : shouldTreatDebtAsPotential(normalizedText, type, detectedIntent)
        ? "pensado"
        : detectedIntent;
  const debt = buildDebtAnalysis({
    amount: effectiveAmount,
    category,
    type,
    recurring,
    intent,
    normalizedText,
  });
  const freedomImpact = calculateFreedomImpact({
    amount: effectiveAmount,
    type,
    intent,
    recurring,
    normalizedText,
    debt,
  });
  const usdConversion = buildUsdConversion({
    amount: effectiveAmount,
    currency,
    quote: dailyUsdQuote,
  });
  const money = createMoney({
    amount: effectiveAmount,
    currency,
    usdConversion,
  });
  const freedomImpactUsd = calculateFreedomImpactUsd({
    amount: effectiveAmount,
    currency,
    type,
    intent,
    recurring,
    normalizedText,
    debt,
    money,
    usdConversion,
  });
  const confidence = detectParserConfidence({
    amount: effectiveAmount,
    category,
    debt,
    intent,
    type,
  });

  return {
    id,
    type,
    amount: effectiveAmount,
    currency,
    money,
    category,
    date,
    recurring,
    impulse,
    coreExpense,
    intent,
    confidence,
    freedomImpact,
    freedomImpactUsd,
    sourceText: text || "Captura sin texto",
    incomeIncrease,
    usdConversion,
    debt,
    antiErrorReview: buildAntiErrorReview({
      amount: effectiveAmount,
      currency,
      category,
      type,
      recurring,
      intent,
      normalizedText,
      freedomImpact,
      debt,
    }),
  };
}

const incomeWords = [
  "cobre",
  "cobré",
  "gane",
  "gané",
  "sueldo",
  "salario",
  "ingreso",
  "me pagaron",
  "aumentaron",
  "aumento de sueldo",
  "aumento salarial",
  "subieron el sueldo",
];

function detectType(text: string): FinancialType {
  if (
    hasAny(text, [
      "deuda",
      "prestamo",
      "tarjeta",
      "tarjeta de credito",
      "compre en cuotas",
      "compre con tarjeta",
      "compre con credito",
      "cuota",
      "cuotas",
      "financie",
      "financiar",
      "financiado",
      "financiacion",
      "credito",
      "hipoteca",
    ])
  ) {
    return "deuda";
  }

  if (
    hasAny(text, [
      "invert",
      "etf",
      "bitcoin",
      "btc",
      "cripto",
      "crypto",
      "altcoin",
      "acciones",
      "bonos",
      "botopera24hs",
      "bot opera24hs",
      "trading algoritmico",
    ])
  ) {
    return "inversion";
  }

  if (hasAny(text, ["ahorr"])) {
    if (isSavingsFundedExpense(text)) {
      return "gasto";
    }

    return "ahorro";
  }

  if (hasAny(text, incomeWords)) {
    return "ingreso";
  }

  if (
    hasAny(text, [
      "quiero",
      "pense",
      "pense en",
      "deberia",
      "conviene",
      "evaluando",
      "considerando",
    ])
  ) {
    return "decision";
  }

  return "gasto";
}

function isSavingsFundedExpense(text: string) {
  return (
    hasAny(text, ["ahorro", "ahorros"]) &&
    hasAny(text, ["saque", "retire", "use", "pague con", "desde mis ahorros"]) &&
    hasAny(text, ["compr", "gaste", "pague"])
  );
}

function detectCategory(text: string, type: FinancialType, indexHint: number) {
  if (
    hasAny(text, ["auto", "coche", "vehiculo", "moto"]) &&
    hasAny(text, ["compr", "financ", "cuota", "credito", "cambiar"])
  ) {
    return "auto";
  }

  if (type === "inversion") {
    if (hasAny(text, ["etf usa", "s&p", "sp500", "voo", "vti", "qqq"])) {
      return "etf_usa";
    }

    if (hasAny(text, ["etf europa", "europa", "vwcg", "imeu"])) {
      return "etf_europa";
    }

    if (
      hasAny(text, [
        "emergentes",
        "mercados emergentes",
        "emerging",
        "eem",
        "iemg",
      ])
    ) {
      return "emergentes";
    }

    if (hasAny(text, ["oro", "gold", "gld"])) {
      return "oro";
    }

    if (
      hasAny(text, [
        "bitcoin",
        "btc",
        "cripto",
        "crypto",
        "altcoin",
        "ethereum",
        "solana",
      ])
    ) {
      return "cripto";
    }

    if (
      hasAny(text, [
        "bienes raices",
        "real estate",
        "reits",
        "reit",
        "inmueble",
        "propiedad",
      ])
    ) {
      return "bienes_raices";
    }

    if (
      hasAny(text, [
        "bot especulacion",
        "bot especulativo",
        "botopera24hs",
        "bot opera24hs",
        "opera24hs",
        "trading algoritmico",
      ])
    ) {
      return "bot_especulacion";
    }

    if (hasAny(text, ["etf", "acciones", "bonos", "inversion"])) {
      return "inversion";
    }
  }

  if (type === "gasto" && /\b(?:luz|agua|internet|electricidad|fibra)\b/.test(text)) {
    return "servicios";
  }

  if (hasAny(text, ["alquiler", "hipoteca", "expensas", "vivienda"])) {
    return "vivienda";
  }

  if (hasAny(text, ["transporte", "uber", "nafta", "bus", "taxi", "auto"])) {
    return "transporte";
  }

  if (hasAny(text, ["comida", "super", "restaurante", "almuerzo", "cena", "delivery"])) {
    return "comida";
  }

  if (hasAny(text, ["viaje", "pasaje", "hotel", "vacaciones", "escapada"])) {
    return "viaje";
  }

  if (hasAny(text, ["ropa", "zapat", "shopping", "lujo", "cartera cara"])) {
    return "ropa";
  }

  if (hasAny(text, ["celular", "iphone", "telefono", "notebook", "laptop", "macbook"])) {
    return "tecnologia";
  }

  if (hasAny(text, ["salida", "boliche", "bar caro", "cena cara", "restaurante caro"])) {
    return "salida";
  }

  if (hasAny(text, incomeWords)) {
    return "salario";
  }

  if (type === "ingreso") {
    return "ingreso";
  }

  if (type === "decision") {
    return "decision";
  }

  return indexHint > 0 ? "varios" : "sin categoria";
}

function detectIntent(text: string): TransactionIntent {
  const normalized = normalize(text);
  if (/\bno\s+(?:he\s+)?(?:cobre|cobrado|inverti|invertido|ahorre|ahorrado|gaste|gastado|pague|pagado|compre|comprado|recibi|recibido)\b/.test(normalized)) {
    return "negado";
  }
  if (
    hasAny(text, [
      "no gaste",
      "no gasté",
      "no compre",
      "no compré",
      "no pague",
      "no pagué",
      "no saque",
      "no saqué",
      "no lo hice",
      "no lo compre",
      "no lo compré",
      "no lo pague",
      "no lo pagué",
      "no lo compre",
      "no lo compre",
      "no lo financie",
      "no tome deuda",
      "pero no",
      "pero no lo hice",
      "pero no compre",
      "pero no compre",
      "evite",
      "evité",
      "lo deje pasar",
    ])
  ) {
    return "negado";
  }

  if (
    hasAny(text, [
      "estoy considerando",
      "estuve pensando",
      "estoy evaluando",
      "lo estoy evaluando",
      "evaluo comprar",
      "estoy viendo si",
    ])
  ) {
    return "pensado";
  }

  if (
    hasAny(text, [
      "pense en",
      "estoy pensando",
      "considere",
      "estuve por comprar",
      "estuve por gastar",
    ])
  ) {
    return "pensado";
  }

  if (
    hasAny(text, [
      "quiero",
      "voy a",
      "planeo",
      "me gustaria",
      "deberia",
      "tengo ganas de",
      "me tienta comprar",
      "quiero financiar",
    ])
  ) {
    return "intencion";
  }

  if (/\b(?:tengo que|hay que|me falta|me toca|debo) (?:pagar|comprar|gastar|invertir)\b/.test(normalized)) {
    return "intencion";
  }
  // A balance, refund or quoted price isn't evidence of a purchase.
  if (/\b(?:me quedan?|me (?:devolvieron|reintegraron|reembolsaron)|solo (?:mire|vi)|saldo disponible)\b/.test(normalized)) {
    return "pensado";
  }
  if (/\bsi (?:gasto|gastara|compro|pago|invierto|cobro|ahorro)\b/.test(normalized)) {
    return "pensado";
  }
  if (/\bmanana (?:gasto|compro|pago|invierto|cobro|ahorro)\b/.test(normalized)) {
    return "intencion";
  }
  return "real";
}

function detectParserConfidence({
  amount,
  category,
  debt,
  intent,
  type,
}: {
  amount: number;
  category: string;
  debt?: DebtAnalysis;
  intent: TransactionIntent;
  type: FinancialType;
}): ParserConfidence {
  if (amount <= 0 || debt?.certainty === "insuficiente") {
    return "baja";
  }

  if (
    intent !== "real" ||
    debt?.certainty === "parcial" ||
    category === "sin categoria" ||
    category === "varios" ||
    type === "decision"
  ) {
    return "media";
  }

  return "alta";
}

function detectRecurring(text: string, category: string) {
  return (
    hasAny(text, [
      "mensual",
      "cada mes",
      "todos los meses",
      "por mes",
      "recurrente",
      "suscripcion",
      "suscripción",
    ]) ||
    category === "vivienda" ||
    (category === "servicios" && /\b(?:pague|pagamos|pago|factura|cuenta)\b/.test(text))
  );
}

function detectImpulse(
  text: string,
  category: string,
  amount: number,
  type: FinancialType,
) {
  if (["ingreso", "inversion", "ahorro"].includes(type)) {
    return false;
  }

  return (
    hasAny(text, ["ansiedad", "comparacion", "comparación", "ego", "impulso", "capricho", "antojo"]) ||
    (["ropa", "varios", "sin categoria"].includes(category) && amount >= 300)
  );
}

function shouldCreateAmountlessDecision(text: string) {
  return (
    detectAntiErrorSignals({
      amount: 0,
      currency: "USD",
      category: detectCategory(text, detectType(text), 0),
      type: detectType(text),
      text,
      intent: detectIntent(text),
    }).length > 0
  );
}

function shouldIgnoreNumberMatch(segment: string, match: RegExpMatchArray) {
  const matchIndex = match.index ?? 0;
  const after = normalize(
    segment.slice(matchIndex + match[0].length, matchIndex + match[0].length + 20),
  );
  const before = normalize(segment.slice(Math.max(0, matchIndex - 12), matchIndex));

  return (
    /^\s*(cuota|cuotas|mes|meses|hora|horas|dia|dias|semana|semanas)/.test(
      after,
    ) ||
    (/(en|a)\s*$/.test(before) && /^\s*(cuota|cuotas)/.test(after))
  );
}

const calendarDatePattern = /\b(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}(?:[-/]\d{2,4})?)\b/g;

function detectDate(text: string, today: Date) {
  const explicit = text.match(calendarDatePattern)?.[0];
  if (explicit) {
    const parts = explicit.split(/[-/]/).map(Number);
    const [day, month, year = today.getFullYear()] =
      parts[0] > 999 ? parts.reverse() : parts;
    const parsed = new Date(year < 100 ? 2000 + year : year, month - 1, day);
    if (parsed.getDate() === day && parsed.getMonth() === month - 1) {
      return toLocalDateKey(parsed);
    }
  }
  const date = new Date(today);

  if (/\bayer\b/.test(text)) {
    return toLocalDateKey(addLocalDays(date, -1));
  }

  return toLocalDateKey(date);
}

function detectCurrency(text: string, fallbackCurrency = "USD") {
  const normalized = normalize(text);

  if (/\b(?:eur|euros?)\b|€/.test(normalized)) return "EUR";
  if (/\b(?:ars|pesos argentinos)\b/.test(normalized)) return "ARS";

  if (hasAny(normalized, ["uyu", "pesos", "$u"])) {
    return "UYU";
  }

  if (hasAny(normalized, ["usd", "dolares", "us$"])) {
    return "USD";
  }

  return normalizeCurrencyCode(fallbackCurrency);
}

function detectIncomeBase(text: string) {
  const incomeMatch = text.match(
    /(?:cobre|cobré|sueldo|salario|ingreso|me pagaron|aumentaron(?: el sueldo)?|aumento(?: de sueldo)?|aumento salarial|subieron el sueldo)\s*(?:de)?\s*(?:US\$|USD|UYU|\$)?\s*(\d+(?:[.,]\d+)?)/i,
  );

  return incomeMatch ? parseAmount(incomeMatch[1]) : 0;
}

function detectIncomeIncrease(text: string) {
  return hasAny(text, [
    "aumentaron",
    "aumento de sueldo",
    "aumento salarial",
    "subieron el sueldo",
  ]);
}

function splitSegments(text: string) {
  return text
    .split(/[\n;]+|(?<!\d)[.,]+|[.,]+(?!\d)|\s+y\s+|\s+e\s+|\s+tambien\s+|\s+también\s+/i)
    .map((segment) => segment.trim())
    .filter(Boolean);
}

function shouldCarryNextSegmentIntent(segment: string, nextSegment: string) {
  if (!nextSegment) {
    return false;
  }

  const segmentHasAmount = /\d/.test(segment);
  const nextHasAmount = /\d/.test(nextSegment);
  const nextIsNegation = detectIntent(nextSegment) === "negado";

  if (!nextHasAmount && nextIsNegation) {
    return true;
  }

  return (
    segmentHasAmount &&
    !nextHasAmount &&
    isContextualAntiErrorContext(nextSegment)
  );
}

function isContextualAntiErrorContext(text: string) {
  return (
    detectIntent(text) === "real" &&
    hasAny(text, [
      "ansiedad",
      "ansioso",
      "aburrimiento",
      "aburrido",
      "comparacion",
      "todos tienen",
      "todos lo tienen",
      "todos van",
      "estatus",
      "status",
      "fomo",
      "impulso",
      "capricho",
      "me lo merezco",
      "me merezco",
    ])
  );
}

function mergeDuplicatedIncome(items: DetectedFinancialItem[]) {
  const seen = new Set<string>();

  return items.filter((item) => {
    const key = `${item.type}-${item.amount}-${item.category}-${item.sourceText}`;

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

import { toLocalDateKey } from "../local-date";
import type {
  DetectedFinancialItem,
  FinancialFolder,
  FinancialNote,
  FinancialType,
  TransactionIntent,
} from "./types";

export const NOTE_FOLDERS: FinancialFolder[] = [
  "Captura rapida",
  "Gastos",
  "Ingresos",
  "Inversiones",
  "Compras grandes",
  "Errores financieros",
  "Resumen mensual",
  "Numero libertad financiera",
  "Macro / Liquidez",
];

export const NOTE_UI_FOLDERS: FinancialFolder[] = [
  "Captura rapida",
  "Gastos",
  "Ingresos",
  "Compras grandes",
];

export const EDITABLE_FINANCIAL_TYPES: Exclude<
  FinancialType,
  "inversion" | "ahorro" | "deuda" | "decision"
>[] = ["gasto", "ingreso"];

export function noteMatchesUiFolder(
  note: FinancialNote,
  folder: FinancialFolder,
) {
  if (folder === "Captura rapida") {
    return note.folder === folder;
  }

  const hasMatchingAnalysis = note.analysis.some((item) =>
    itemMatchesUiFolder(item, folder),
  );

  return hasMatchingAnalysis || (note.analysis.length === 0 && note.folder === folder);
}

function itemMatchesUiFolder(
  item: DetectedFinancialItem,
  folder: FinancialFolder,
) {
  if (item.ignored) {
    return false;
  }

  if (folder === "Ingresos") {
    return item.type === "ingreso";
  }

  const isLargePurchase =
    item.type === "deuda" || Boolean(item.antiErrorReview?.applies);

  if (folder === "Compras grandes") {
    return isLargePurchase;
  }

  if (folder === "Gastos") {
    return item.type === "gasto" && !isLargePurchase;
  }

  return noteFolderNameForType(item.type) === folder;
}

function noteFolderNameForType(type: FinancialType): FinancialFolder {
  if (type === "ingreso") {
    return "Ingresos";
  }

  if (type === "gasto") {
    return "Gastos";
  }

  if (type === "deuda") {
    return "Compras grandes";
  }

  if (type === "inversion") {
    return "Inversiones";
  }

  return "Captura rapida";
}

const SPANISH_MONTH_LABELS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

export function financialNoteMonthYearLabel(
  note: Pick<FinancialNote, "movementDate" | "createdAt">,
) {
  const dateKey = note.movementDate || toLocalDateKey(note.createdAt);
  const [year, month] = dateKey.split("-").map(Number);
  const monthLabel = SPANISH_MONTH_LABELS[month - 1];

  return monthLabel && Number.isFinite(year) ? `${monthLabel} ${year}` : "";
}

export function sortFinancialNotesByRecency<
  T extends Pick<FinancialNote, "movementDate" | "updatedAt">,
>(notes: readonly T[]) {
  return [...notes].sort((left, right) => {
    const leftMovementDate = left.movementDate ?? left.updatedAt.slice(0, 10);
    const rightMovementDate = right.movementDate ?? right.updatedAt.slice(0, 10);
    const movementDateOrder = rightMovementDate.localeCompare(leftMovementDate);

    return movementDateOrder || Date.parse(right.updatedAt) - Date.parse(left.updatedAt);
  });
}

const typeLabels: Record<FinancialType, string> = {
  gasto: "Gasto",
  ingreso: "Ingreso",
  inversion: "Inversion",
  ahorro: "Ahorro",
  deuda: "Deuda",
  decision: "Decision",
};

const intentLabels: Record<TransactionIntent, string> = {
  real: "Real",
  intencion: "Intencion",
  pensado: "Pensado",
  negado: "Negado",
};

export function financialTypeLabel(type: FinancialType) {
  return typeLabels[type];
}

export function intentLabel(intent: TransactionIntent) {
  return intentLabels[intent];
}

export function createEmptyNote(folder: FinancialFolder = "Captura rapida") {
  const currentDate = new Date();
  const now = currentDate.toISOString();

  return {
    id: crypto.randomUUID(),
    folder,
    currency: "UYU",
    movementDate: toLocalDateKey(currentDate),
    title: "Nueva captura",
    body: "",
    createdAt: now,
    updatedAt: now,
    analysis: [],
    confirmedTransactionIds: [],
  } satisfies FinancialNote;
}

export function financialNoteAnalysisDate(
  note: Pick<FinancialNote, "createdAt" | "updatedAt" | "movementDate">,
) {
  const movementDate = localDateFromKey(note.movementDate);

  if (movementDate) {
    return movementDate;
  }

  const parsed = new Date(note.updatedAt || note.createdAt);

  if (Number.isNaN(parsed.getTime())) {
    return new Date();
  }

  return parsed;
}

function localDateFromKey(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined;
  }

  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(year, month - 1, day, 12);

  return toLocalDateKey(parsed) === value ? parsed : undefined;
}

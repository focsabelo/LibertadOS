import type { DebtAnalysis } from "../finance";
import type { Money } from "../money";

export type FinancialType =
  | "gasto"
  | "ingreso"
  | "inversion"
  | "ahorro"
  | "deuda"
  | "decision";

export type TransactionIntent = "real" | "intencion" | "pensado" | "negado";
export type ParserConfidence = "alta" | "media" | "baja";
export type AntiErrorRiskLevel = "bajo" | "medio" | "alto";
export type AntiErrorAction =
  | "esperar"
  | "revisar"
  | "descartar"
  | "confirmar"
  | "convertir_en_plan";

export type AntiErrorReview = {
  applies: boolean;
  riskLevel: AntiErrorRiskLevel;
  detectedEnemies: string[];
  signals: string[];
  checklist: string[];
  monthlyCost: number;
  annualCost: number;
  fireImpact: number;
  investmentAlternative: number;
  suggestedAction: AntiErrorAction;
  recommendation?: string;
  confirmableBlockReason?: string;
};

export type DailyUsdQuote = {
  uyuPerUsd: number;
  date: string;
  source: string;
};

export type UsdConversion = {
  originalAmount: number;
  originalCurrency: "UYU";
  convertedAmount: number;
  convertedCurrency: "USD";
  rate: number;
  date: string;
  source: string;
};

export type FinancialFolder =
  | "Captura rapida"
  | "Gastos"
  | "Ingresos"
  | "Inversiones"
  | "Compras grandes"
  | "Errores financieros"
  | "Resumen mensual"
  | "Numero libertad financiera"
  | "Macro / Liquidez";

export type DetectedFinancialItem = {
  id: string;
  type: FinancialType;
  amount: number;
  currency: string;
  category: string;
  date: string;
  recurring: boolean;
  impulse: boolean;
  coreExpense: boolean;
  intent: TransactionIntent;
  confidence: ParserConfidence;
  money: Money;
  freedomImpact: number;
  freedomImpactUsd?: number;
  sourceText: string;
  incomeIncrease?: boolean;
  ignored?: boolean;
  usdConversion?: UsdConversion;
  debt?: DebtAnalysis;
  antiErrorReview?: AntiErrorReview;
};

export type FinancialNote = {
  id: string;
  folder: FinancialFolder;
  currency: string;
  movementDate?: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  analysis: DetectedFinancialItem[];
  confirmedTransactionIds: string[];
  pendingReconfirmation?: boolean;
};

export type ConfirmedFinancialTransaction = DetectedFinancialItem & {
  noteId: string;
  noteTitle: string;
  confirmedAt: string;
};

export type AnalyzeFinancialNoteOptions = {
  defaultCurrency?: string;
  dailyUsdQuote?: DailyUsdQuote;
};

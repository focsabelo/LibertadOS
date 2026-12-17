import { DEFAULT_UYU_PER_USD_ANALYSIS_RATE } from "../money";
import type {
  BotOpera24hsInvestment,
  IncomeIncreaseRuleSettings,
  PortfolioAssetClass,
  TargetPortfolioSettings,
  WealthMilestone,
  WeeklyExecutionItem,
  FreedomInputs,
} from "./types";

export { DEFAULT_UYU_PER_USD_ANALYSIS_RATE };

export const DEFAULT_FREEDOM_INPUTS: FreedomInputs = {
  netWorth: 0,
  investedCapital: 0,
  estimatedMonthlyIncome: 0,
  desiredMonthlySpend: 0,
  monthlyContribution: 0,
  expectedAnnualReturn: 7,
};

export const CORE_EXPENSE_CATEGORIES = ["vivienda", "transporte", "comida"] as const;

export const FIRE_REDUCTION_LEVELS = [10, 50, 100, 250] as const;

export const DEFAULT_INVESTMENT_RATE = 0.2;

export const LIFESTYLE_BIG_PURCHASE_THRESHOLD = 1000;

export const LIFESTYLE_HIGH_CORE_EXPENSE_SHARE = 50;

export const DEFAULT_INCOME_INCREASE_RULE_SETTINGS: IncomeIncreaseRuleSettings = {
  investmentPercent: 70,
  lifestylePercent: 20,
  treatPercent: 10,
};

export const PORTFOLIO_ASSET_CLASSES: readonly {
  assetClass: PortfolioAssetClass;
  label: string;
}[] = [
  { assetClass: "etf_usa", label: "ETF USA" },
  { assetClass: "etf_europa", label: "ETF Europa" },
  { assetClass: "emergentes", label: "Emergentes" },
  { assetClass: "oro", label: "Oro" },
  { assetClass: "cripto", label: "Cripto" },
  { assetClass: "bienes_raices", label: "Bienes raices" },
  {
    assetClass: "bot_especulacion",
    label: "Bot especulacion (trading algoritmico)",
  },
];

export const DEFAULT_TARGET_PORTFOLIO_SETTINGS: TargetPortfolioSettings = {
  targets: {
    etf_usa: 25,
    etf_europa: 25,
    emergentes: 25,
    oro: 10,
    cripto: 5,
    bienes_raices: 5,
    bot_especulacion: 5,
  },
  manualAmounts: {
    etf_usa: 0,
    etf_europa: 0,
    emergentes: 0,
    oro: 0,
    cripto: 0,
    bienes_raices: 0,
    bot_especulacion: 0,
  },
  customAssets: [],
  hiddenAssetClasses: [],
  policy: {
    monthlyContributionTarget: 1800,
    salaryInvestmentPercent: 20,
    rebalanceFrequency: "trimestral",
    automaticInvestmentRule:
      "Invertir mediante transferencia automatica apenas entra el dinero; no depender de motivacion ni fuerza de voluntad.",
    indexCoreRule:
      "La base son indices simples: ETF USA, ETF Europa y emergentes. El bot especulativo queda acotado por su porcentaje objetivo.",
    incomeIncreaseRule:
      "Aplicar 70/20/10 a aumentos: 70% ahorro o inversion, 20% mejora de vida y 10% gusto personal.",
    weeklyReviewRule:
      "Revisar numeros una vez por semana: ingresos, gastos, deuda, aporte, impulsos y proximo hito.",
    drawdownRule: "No vender por caidas de mercado sin esperar 48 horas.",
    strongRallyRule: "No aumentar riesgo por euforia sin revisar la politica.",
    criptoRule:
      "Comprar cripto (BTC y altcoins) directo como activo, mantenerlo dentro del objetivo y no aumentarlo por FOMO.",
    goldRule:
      "Usar oro preferentemente via ETF con replica fisica como proteccion, no como apuesta de rendimiento.",
    individualStocksRule:
      "Acciones individuales y trading fuera del bot especulativo requieren analisis, seguimiento y regla explicita.",
    realEstateRule:
      "Inmuebles despues de construir capital: evaluar garantia, deuda, flujo, TAE y margen mensual.",
    noTouchRule:
      "No tocar el plan por panico, FOMO o comparacion sin esperar 48 horas.",
    ruleTitles: {
      monthlyContributionTarget: "Aporte mensual objetivo",
      salaryInvestmentPercent: "Porcentaje de salario",
      automaticInvestmentRule: "Inversion automatica",
      indexCoreRule: "Indices primero",
      incomeIncreaseRule: "Aumentos 70/20/10",
      weeklyReviewRule: "Revision semanal",
      drawdownRule: "Caidas fuertes",
      strongRallyRule: "Subidas fuertes",
      criptoRule: "Cripto",
      goldRule: "Oro",
      individualStocksRule: "Acciones individuales",
      realEstateRule: "Inmuebles",
      noTouchRule: "No tocar el plan",
    },
    customRules: [],
    deletedRuleKeys: [],
    lastReviewedAt: undefined,
    changeFriction: "review",
  },
};

export const DEFAULT_BOT_OPERA24HS_INVESTMENT: BotOpera24hsInvestment = {
  name: "Bot especulacion (trading algoritmico)",
  botNumber: "Bot 1",
  startDate: "2026-01-01",
  initialCapital: 0,
  monthlyContribution: 0,
  reinvestmentRule: "Reinvertir cuando el capital pendiente alcance el minimo.",
  reinvestmentMinimum: 500,
  monthlyResults: [],
};

export const DEFAULT_WEALTH_MILESTONES: readonly WealthMilestone[] = [
  {
    id: "bot_10k",
    label: "Bot 10K",
    description:
      "Acumular US$10.000 de capital operativo en el bot de trading algoritmico. El costo del bot se lee separado del capital operativo.",
    targetAmount: 12000,
    operationalTargetAmount: 10000,
    setupCostAmount: 2000,
    basis: "bot_operational_capital",
    valueKind: "usd",
    unlockConditions: [
      "Bot comprado",
      "Bot funcionando",
      "Registro mensual real",
      "Capital operativo confirmado",
    ],
    riskNotes: [
      "El costo del bot no se mezcla con capital operativo.",
      "No contar promesas, backtests ni saldo sin registro mensual.",
    ],
    readingRule:
      "Realidad: capital operativo confirmado. Simulacion: meses estimados, sin modificar patrimonio real.",
  },
  {
    id: "bot_50k",
    label: "Bot 50K",
    description:
      "Juntar US$50.000 de capital operativo real en el bot.",
    targetAmount: 50000,
    basis: "bot_operational_capital",
    valueKind: "usd",
    unlockConditions: [
      "Capital operativo confirmado",
      "Historial mensual",
      "Rentabilidad real",
    ],
    riskNotes: [
      "No contar capital prometido ni simulaciones.",
      "Separar resultados reales de expectativa de rentabilidad.",
    ],
    readingRule:
      "Solo cuenta capital operativo real confirmado en el bot.",
  },
  {
    id: "first_section8_property",
    label: "Primera casa Section 8",
    description:
      "Habilitar y ejecutar la primera compra de una propiedad Section 8.",
    targetAmount: 1,
    basis: "section8_property_count",
    valueKind: "properties",
    unlockConditions: [
      "Down payment",
      "Costos iniciales",
      "Mentoria",
      "Reserva de 6 meses",
      "Cash flow pasivo neto estimado >= US$300/mes",
    ],
    riskNotes: [
      "No contar una compra sin gastos reales cargados.",
      "La vacancia y mantenimiento deben entrar antes de leer cash flow.",
    ],
    readingRule:
      "Cuenta solo una propiedad ejecutada y revisada con cash flow neto estimado.",
  },
  {
    id: "three_properties",
    label: "3 propiedades",
    description:
      "Llegar a 3 propiedades con cash flow neto positivo.",
    targetAmount: 3,
    basis: "positive_cash_flow_property_count",
    valueKind: "properties",
    unlockConditions: [
      "3 propiedades confirmadas",
      "Cash flow neto positivo",
      "Gastos reales cargados",
    ],
    riskNotes: [
      "No contar propiedades con flujo negativo.",
      "No contar propiedades sin gastos reales cargados.",
    ],
    readingRule:
      "Cuenta solo propiedades con flujo neto positivo y gastos reales.",
  },
  {
    id: "five_stabilized_properties",
    label: "5 propiedades",
    description:
      "Llegar a 5 propiedades estabilizadas.",
    targetAmount: 5,
    basis: "positive_cash_flow_property_count",
    valueKind: "properties",
    unlockConditions: [
      "Reservas completas",
      "Property manager",
      "Vacancia soportable",
      "Cash flow neto positivo",
    ],
    riskNotes: [
      "Una propiedad sin reserva completa no se lee como estabilizada.",
      "El flujo neto debe sobrevivir vacancia y administracion.",
    ],
    readingRule:
      "Cuenta solo propiedades estabilizadas con reservas y flujo neto positivo.",
  },
  {
    id: "net_worth_500k",
    label: "US$500K patrimonio",
    description:
      "Alcanzar US$500.000 de patrimonio real confirmado.",
    targetAmount: 500000,
    basis: "net_worth",
    valueKind: "usd",
    unlockConditions: [
      "Patrimonio real confirmado",
      "Activos y deudas actualizados",
      "Reservas separadas de simulaciones",
    ],
    riskNotes: [
      "No contar valuaciones infladas ni capital prometido.",
      "Separar patrimonio real de escenarios simulados.",
    ],
    readingRule:
      "Usa patrimonio neto confirmado: activos reales menos deudas reales.",
  },
  {
    id: "net_worth_1m",
    label: "US$1M + cash flow",
    description:
      "Alcanzar US$1.000.000 de patrimonio confirmado + US$3.000-6.000/mes de cash flow neto.",
    targetAmount: 1000000,
    basis: "net_worth",
    valueKind: "usd",
    unlockConditions: [
      "US$1.000.000 de patrimonio confirmado",
      "US$3.000-6.000/mes de cash flow neto",
      "Reservas y deuda revisadas",
    ],
    riskNotes: [
      "Esta etapa representa libertad financiera parcial o total.",
      "El cash flow debe ser neto, no ingreso bruto.",
    ],
    readingRule:
      "El patrimonio se mide confirmado; el cash flow debe ser neto y recurrente.",
  },
];

export const WEEKLY_EXECUTION_ITEMS: readonly WeeklyExecutionItem[] = [
  { id: "review_income", label: "Revisar ingresos confirmados" },
  { id: "review_expenses", label: "Revisar gastos confirmados" },
  { id: "confirm_monthly_investment", label: "Confirmar aporte del mes" },
  { id: "detect_emotional_purchases", label: "Detectar compras emocionales" },
  { id: "detect_fomo_impulse", label: "Detectar FOMO o impulso" },
  { id: "review_new_debt", label: "Revisar deuda nueva" },
  { id: "review_roadmap", label: "Revisar avance del roadmap" },
  { id: "define_weekly_action", label: "Definir accion financiera semanal" },
];

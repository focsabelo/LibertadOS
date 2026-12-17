import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MonthlyReviewPanel } from "../src/components/libertad-dashboard/monthly-review-panel";
import {
  buildAvailableMarginUsage,
  buildAvailableMonthlyDetail,
  buildMonthlyExpenseClassification,
  buildMonthlyExpenseExceptions,
  buildMonthlyExpensesSummary,
  buildMonthlyIncomeDetail,
  buildMonthlyReviewAlerts,
  buildMonthlyReviewOperationalFacts,
  buildMonthlyReviewTrendModel,
  buildProjectedMarginDetail,
  monthlyReviewMonthLabel,
} from "../src/components/libertad-dashboard/monthly-review-trend-model";
import {
  analyzeFinancialMargin,
  analyzeMonthlyReview,
  type MonthlyReviewTransaction,
} from "../src/lib/finance";
import { readFileSync } from "node:fs";

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

const trendSource = readFileSync(
  "src/components/libertad-dashboard/monthly-review-trend.tsx",
  "utf8",
);
const monthlyReviewPanelSource = readFileSync(
  "src/components/libertad-dashboard/monthly-review-panel.tsx",
  "utf8",
);
const monthlyReviewModelSource = readFileSync(
  "src/components/libertad-dashboard/monthly-review-trend-model.ts",
  "utf8",
);
const allocationChartSource = readFileSync(
  "src/components/libertad-dashboard/financial-margin-allocation-chart.tsx",
  "utf8",
);
const savingsRateUiSources = [
  monthlyReviewPanelSource,
  monthlyReviewModelSource,
  allocationChartSource,
  trendSource,
  readFileSync(
    "src/components/libertad-dashboard/financial-health-panels.tsx",
    "utf8",
  ),
  readFileSync(
    "src/components/libertad-dashboard/weekly-roadmap-panel.tsx",
    "utf8",
  ),
  readFileSync("src/lib/finance/constants.ts", "utf8"),
  readFileSync("src/lib/finance/lifestyle-inflation.ts", "utf8"),
  readFileSync("src/lib/finance/monthly-review.ts", "utf8"),
];

assert(
  savingsRateUiSources.every(
    (source) => !source.toLocaleLowerCase().includes("tasa de ahorro"),
  ),
  "the savings-rate metric should not appear in user-facing UI or guidance",
);

assert(
  !trendSource.includes("LineChart") &&
    trendSource.includes("Entró") &&
    trendSource.includes("Salió") &&
    trendSource.includes("Sobró") &&
    trendSource.includes("Faltó"),
  "monthly trend should use plain-language monthly rows instead of three lines",
);
assert(
  trendSource.includes("Contra el mes anterior") &&
    trendSource.includes("Ingresos") &&
    trendSource.includes("Gastos") &&
    trendSource.includes("Resultado") &&
    trendSource.includes("Falta un mes comparable"),
  "monthly trend should keep a compact comparison against the previous month",
);
assert(
  monthlyReviewPanelSource.includes("useState(false)") &&
    monthlyReviewPanelSource.includes('label="Ingresos"') &&
    monthlyReviewPanelSource.includes('label="Gastos del mes"') &&
    monthlyReviewPanelSource.includes('label="Disponible del mes"') &&
    monthlyReviewPanelSource.includes("Inversión realizada") &&
    !monthlyReviewPanelSource.includes("Gastos previstos y realizados") &&
    !monthlyReviewPanelSource.includes("Margen proyectado") &&
    !monthlyReviewPanelSource.includes("Efectivo disponible") &&
    monthlyReviewPanelSource.includes("buildMonthlyReviewOperationalFacts") &&
    monthlyReviewPanelSource.includes("buildAvailableMarginUsage") &&
    !monthlyReviewPanelSource.includes('label="Margen disponible"'),
  "monthly review should present the 3-step balance and connected investment strip with plain-language labels",
);
assert(
  monthlyReviewPanelSource.includes("FinancialMarginAllocationChart") &&
    monthlyReviewPanelSource.includes("MarginBreakdown") &&
    monthlyReviewPanelSource.includes("Clasificación de gastos") &&
    monthlyReviewPanelSource.includes("Esenciales") &&
    monthlyReviewPanelSource.includes("No esenciales") &&
    monthlyReviewPanelSource.includes("detailsOpen") &&
    monthlyReviewPanelSource.includes("monthly-review-details-") &&
    monthlyReviewPanelSource.includes("Ver detalle del cálculo") &&
    monthlyReviewPanelSource.includes("buildMonthlyReviewAlerts(margin)") &&
    monthlyReviewPanelSource.includes("alerts.length > 0") &&
    !monthlyReviewPanelSource.includes("MonthlyReviewWaterfall") &&
    !monthlyReviewPanelSource.includes("monthlyReviewStatusCopy") &&
    !monthlyReviewPanelSource.includes("Lectura practica") &&
    !monthlyReviewPanelSource.includes("recommendation") &&
    !monthlyReviewPanelSource.includes("Dependencia del sueldo") &&
    !monthlyReviewPanelSource.includes("Cierre operativo") &&
    !monthlyReviewPanelSource.includes("<FireRow"),
  "monthly review should pair income allocation and expense classification with collapsible calculation detail and deviation-only alerts",
);
assert(
  !monthlyReviewPanelSource.includes('label="Compras grandes"') &&
    !monthlyReviewPanelSource.includes('label="Compras con impulso"') &&
    monthlyReviewPanelSource.includes("buildMonthlyExpenseExceptions(analysis)") &&
    monthlyReviewPanelSource.includes("expenseExceptions.length > 0") &&
    monthlyReviewPanelSource.includes("Análisis de gastos") &&
    !monthlyReviewPanelSource.includes('type="checkbox"') &&
    !monthlyReviewPanelSource.includes("SectionSubnavigation"),
  "big and impulse purchases should render only as exception items inside Análisis de gastos without tabs or checklists",
);
assert(
  monthlyReviewPanelSource.includes("historyOpen") &&
    monthlyReviewPanelSource.includes("monthly-review-history-") &&
    monthlyReviewPanelSource.includes("aria-expanded={expanded}") &&
    monthlyReviewPanelSource.includes("aria-controls={controlsId}") &&
    monthlyReviewPanelSource.includes("Evolución y comparación histórica") &&
    monthlyReviewPanelSource.includes("analysis.hasConfirmedData || trendModel.hasData") &&
    monthlyReviewPanelSource.includes("MonthlyReviewTrend") &&
    monthlyReviewPanelSource.includes("MonthlyReviewComparison"),
  "monthly history and previous-month comparison should share one accessible disclosure",
);
assert(
  allocationChartSource.includes("Distribución del ingreso") &&
    allocationChartSource.includes('fixed: "#configuracion-gastos"') &&
    allocationChartSource.includes('variable: "#notas"') &&
    allocationChartSource.includes("exactCurrencyFormatter") &&
    !allocationChartSource.includes("SummaryValue") &&
    !allocationChartSource.includes("Los egresos superan el ingreso"),
  "allocation chart should show aligned USD and percent rows with fixed-expenses and notes links and no duplicate summary boxes or alert banners",
);
assert(
  monthlyReviewMonthLabel("2026-07") === "julio 2026",
  "current and previous months should use a full Spanish month label",
);

const transactions: MonthlyReviewTransaction[] = [
  { type: "ingreso", amount: 1_800, currency: "USD", date: "2026-06-10", intent: "real" },
  { type: "gasto", amount: 1_000, currency: "USD", date: "2026-06-18", intent: "real" },
  { type: "gasto", amount: 500, currency: "USD", date: "2026-06-20", intent: "real", ignored: true },
  { type: "ingreso", amount: 300, currency: "USD", date: "2026-07-03", intent: "real" },
  { type: "gasto", amount: 800, currency: "USD", date: "2026-07-12", intent: "real" },
  {
    type: "deuda",
    amount: 2_000,
    currency: "USD",
    date: "2026-07-15",
    intent: "real",
    debt: { monthlyMarginImpact: 100 },
  },
  { type: "gasto", amount: 900, currency: "USD", date: "fecha-invalida", intent: "real" },
];

const model = buildMonthlyReviewTrendModel({
  transactions,
  currentMonthKey: "2026-07",
  currentReview: { monthlyIncome: 2300, monthlyExpenses: 800, debtAdded: 100 },
});

assert(model.hasData, "confirmed monthly movements should enable the trend");
assert(
  model.points.map((point) => point.monthKey).join(",") === "2026-06,2026-07",
  "months should be ordered chronologically and invalid dates ignored",
);
assert(
  JSON.stringify(model.points.map(({ income, outflows, result }) => ({ income, outflows, result }))) ===
    JSON.stringify([
      { income: 1_800, outflows: 1_000, result: 800 },
      { income: 2_300, outflows: 900, result: 1_400 },
    ]),
  "the current salary, real movements, and debt pressure should reconcile by month",
);
assert(
  JSON.stringify(model.comparison) ===
    JSON.stringify({
      previousMonthKey: "2026-06",
      incomeChange: -1_500,
      outflowsChange: -100,
      resultChange: -1_400,
      savingRateChange: -244.44,
    }),
  "comparison should use confirmed movements from both calendar months",
);

const limited = buildMonthlyReviewTrendModel({
  transactions: Array.from({ length: 7 }, (_, index) => ({
    type: "ingreso",
    amount: 100 + index,
    currency: "USD",
    date: `2026-${String(index + 1).padStart(2, "0")}-01`,
    intent: "real",
  })),
  currentMonthKey: "2026-07",
});

const withFixed = buildMonthlyReviewTrendModel({
  transactions,
  currentMonthKey: "2026-07",
  currentReview: { monthlyIncome: 2300, monthlyExpenses: 892, debtAdded: 100 },
});
assert(
  withFixed.points[0]?.outflows === 1000 && withFixed.points[1]?.outflows === 992 &&
    withFixed.comparison?.outflowsChange === model.comparison?.outflowsChange,
  "the chart adds current fixed costs without treating them as confirmed historical transactions",
);

assert(
  limited.points.length === 6 && limited.points[0]?.monthKey === "2026-02",
  "the chart should retain only the six latest months with data",
);

const empty = buildMonthlyReviewTrendModel({
  transactions: [],
  currentMonthKey: "2026-07",
});

assert(
  empty.hasData === false &&
    empty.points.length === 0 &&
    empty.comparison === undefined,
  "no confirmed monthly data should produce an explicit empty state",
);

assert(
  buildMonthlyExpenseExceptions({
    hasConfirmedData: true,
    bigPurchaseCount: 0,
    emotionalPurchaseCount: 0,
  }).length === 0,
  "months without big or impulse purchases should omit the expense analysis section",
);
assert(
  JSON.stringify(
    buildMonthlyExpenseExceptions({
      hasConfirmedData: true,
      bigPurchaseCount: 2,
      emotionalPurchaseCount: 0,
    }),
  ) === JSON.stringify([{ key: "big_purchases", label: "Compras grandes", count: 2 }]),
  "expense analysis should show only big purchases when impulse count is zero",
);
assert(
  JSON.stringify(
    buildMonthlyExpenseExceptions({
      hasConfirmedData: true,
      bigPurchaseCount: 0,
      emotionalPurchaseCount: 1,
    }),
  ) === JSON.stringify([{ key: "impulse_purchases", label: "Compras con impulso", count: 1 }]),
  "expense analysis should show only impulse purchases when big purchase count is zero",
);
assert(
  JSON.stringify(
    buildMonthlyExpenseExceptions({
      hasConfirmedData: true,
      bigPurchaseCount: 1,
      emotionalPurchaseCount: 3,
    }),
  ) ===
    JSON.stringify([
      { key: "big_purchases", label: "Compras grandes", count: 1 },
      { key: "impulse_purchases", label: "Compras con impulso", count: 3 },
    ]),
  "expense analysis should show both indicators when both are present",
);
assert(
  buildMonthlyExpenseExceptions({
    hasConfirmedData: false,
    bigPurchaseCount: 2,
    emotionalPurchaseCount: 1,
  }).length === 0 &&
    buildMonthlyExpenseExceptions({
      hasConfirmedData: true,
      bigPurchaseCount: -1,
      emotionalPurchaseCount: Number.NaN,
    }).length === 0,
  "unconfirmed or invalid counts should not emit expense exceptions",
);

const healthyMargin = analyzeFinancialMargin({
  today: new Date(2026, 6, 15),
  transactions: [
    { type: "ingreso", amount: 2_000, currency: "USD", date: "2026-07-02", intent: "real" },
    { type: "gasto", amount: 500, currency: "USD", date: "2026-07-05", category: "comida", intent: "real" },
    { type: "gasto", amount: 200, currency: "USD", date: "2026-07-08", category: "ocio", intent: "real" },
  ],
  fixedExpenses: [{ name: "Alquiler", category: "vivienda", currency: "USD", monthlyAmount: 600 }],
});
assert(
  buildMonthlyReviewAlerts(healthyMargin).length === 0,
  "a healthy positive margin without high debt should emit no alerts",
);
const emptyMargin = analyzeFinancialMargin({
  today: new Date(2026, 6, 15),
  transactions: [],
});
assert(
  buildMonthlyReviewAlerts(emptyMargin).length === 0,
  "an empty month should emit no alerts",
);
const missingIncomeAlerts = buildMonthlyReviewAlerts(
  analyzeFinancialMargin({
    today: new Date(2026, 6, 15),
    transactions: [],
    fixedExpenses: [{ name: "Internet", category: "servicios", currency: "USD", monthlyAmount: 50 }],
  }),
);
assert(
  missingIncomeAlerts.length === 1 &&
    missingIncomeAlerts[0]?.key === "missing_income" &&
    missingIncomeAlerts[0]?.tone === "amber",
  "outflows without income should emit one amber missing-income alert",
);
const tightMarginAlerts = buildMonthlyReviewAlerts(
  analyzeFinancialMargin({
    today: new Date(2026, 6, 15),
    transactions: [
      { type: "ingreso", amount: 1_000, currency: "USD", date: "2026-07-02", intent: "real" },
      { type: "gasto", amount: 950, currency: "USD", date: "2026-07-05", intent: "real" },
    ],
  }),
);
assert(
  tightMarginAlerts.length === 0,
  "a positive margin below 10% without debt pressure should stay calm and emit no alert",
);
const deficitAndDebtAlerts = buildMonthlyReviewAlerts(
  analyzeFinancialMargin({
    today: new Date(2026, 6, 15),
    transactions: [
      { type: "ingreso", amount: 1_000, currency: "USD", date: "2026-07-02", intent: "real" },
      { type: "gasto", amount: 800, currency: "USD", date: "2026-07-05", intent: "real" },
      {
        type: "deuda",
        amount: 2_000,
        currency: "USD",
        date: "2026-06-10",
        intent: "real",
        debt: { monthlyMarginImpact: 350 },
      },
    ],
  }),
);
assert(
  JSON.stringify(deficitAndDebtAlerts.map(({ key, tone }) => ({ key, tone }))) ===
    JSON.stringify([
      { key: "deficit", tone: "red" },
      { key: "debt_pressure", tone: "red" },
    ]),
  "deficit and >=35% debt pressure should emit distinct red deviation alerts",
);
const moderateDebtAlerts = buildMonthlyReviewAlerts(
  analyzeFinancialMargin({
    today: new Date(2026, 6, 15),
    transactions: [
      { type: "ingreso", amount: 1_000, currency: "USD", date: "2026-07-02", intent: "real" },
      {
        type: "deuda",
        amount: 1_200,
        currency: "USD",
        date: "2026-07-05",
        intent: "real",
        debt: { monthlyMarginImpact: 200 },
      },
    ],
  }),
);
assert(
  moderateDebtAlerts.length === 1 &&
    moderateDebtAlerts[0]?.key === "debt_pressure" &&
    moderateDebtAlerts[0]?.tone === "amber",
  "20%-34.9% debt pressure with healthy margin should emit one amber alert",
);

assert(
  JSON.stringify(buildMonthlyExpenseClassification(healthyMargin)) ===
    JSON.stringify({
      essentialAmount: 1_100,
      nonEssentialAmount: 200,
      essentialPercent: 84.62,
      nonEssentialPercent: 15.38,
      totalOutflow: 1_300,
      includesDebt: false,
    }),
  "expense classification should preserve essential and non-essential amounts and shares",
);
assert(
  buildMonthlyExpenseClassification(emptyMargin).essentialPercent === undefined &&
    buildMonthlyExpenseClassification(emptyMargin).nonEssentialPercent === undefined,
  "expense classification should omit percentages when there are no outflows",
);

const sharedTransactions: MonthlyReviewTransaction[] = [
  { type: "ingreso", amount: 1_000, currency: "USD", date: "2026-07-02", intent: "real" },
  { type: "gasto", amount: 300, currency: "USD", date: "2026-07-05", category: "comida", intent: "real" },
  { type: "inversion", amount: 200, currency: "USD", date: "2026-07-10", intent: "real" },
];
const matchedReview = analyzeMonthlyReview({
  today: new Date(2026, 6, 15),
  transactions: sharedTransactions,
});
const matchedMargin = analyzeFinancialMargin({
  today: new Date(2026, 6, 15),
  transactions: sharedTransactions,
});
const matchedFacts = buildMonthlyReviewOperationalFacts({
  analysis: matchedReview,
  margin: matchedMargin,
});
assert(
  matchedFacts.length === 0,
  "detail facts should stay empty when there is no debt, result divergence, or separate salary reference",
);

const priorDebtTransactions: MonthlyReviewTransaction[] = [
  ...sharedTransactions,
  {
    type: "deuda",
    amount: 1_200,
    currency: "USD",
    date: "2026-06-05",
    intent: "real",
    debt: { monthlyMarginImpact: 100 },
  },
  {
    type: "deuda",
    amount: 600,
    currency: "USD",
    date: "2026-07-12",
    intent: "real",
    debt: { monthlyMarginImpact: 50 },
  },
];
const priorDebtFacts = buildMonthlyReviewOperationalFacts({
  analysis: analyzeMonthlyReview({
    today: new Date(2026, 6, 15),
    transactions: priorDebtTransactions,
    confirmedMonthlyIncome: 1_500,
  }),
  margin: analyzeFinancialMargin({
    today: new Date(2026, 6, 15),
    transactions: priorDebtTransactions,
    estimatedMonthlyIncome: 1_500,
  }),
});
assert(
  JSON.stringify(priorDebtFacts.map((fact) => fact.key)) ===
    JSON.stringify([
      "debt_payments",
      "debt_added",
      "debt_pressure",
      "review_result",
      "salary_reference_margin",
    ]),
  "operational facts should surface current-month debt, debt pressure, prior-debt result difference, and salary reference only when distinct",
);

assert(
  buildProjectedMarginDetail({
    hasMonthFlowData: false,
    availableMonthlyMargin: 0,
    investmentAmount: 0,
  }) === undefined &&
    buildProjectedMarginDetail({
      hasMonthFlowData: true,
      availableMonthlyMargin: 205.6,
      investmentAmount: 0,
    }) === "Antes de invertir" &&
    buildProjectedMarginDetail({
      hasMonthFlowData: true,
      availableMonthlyMargin: 205.6,
      investmentAmount: 133,
    })?.replaceAll("\u00a0", " ") ===
      "Antes de invertir · Resto sin invertir: US$ 72,60" &&
    buildProjectedMarginDetail({
      hasMonthFlowData: true,
      availableMonthlyMargin: 205.6,
      investmentAmount: 205.6,
    }) === "Antes de invertir · Margen totalmente invertido" &&
    buildProjectedMarginDetail({
      hasMonthFlowData: true,
      availableMonthlyMargin: 205.6,
      investmentAmount: 250,
    })?.replaceAll("\u00a0", " ") ===
      "Antes de invertir · US$ 44,40 invertidos sobre el margen" &&
    buildProjectedMarginDetail({
      hasMonthFlowData: true,
      availableMonthlyMargin: -50,
      investmentAmount: 100,
    }) === "Antes de invertir · Inversión fuera del margen del mes",
  "projected margin detail should show remaining uninvested margin only when investment exists without altering the margin formula",
);

assert(
  buildMonthlyIncomeDetail({
    hasMonthFlowData: false,
    marginIncomeSource: "confirmed",
  }) === undefined &&
    buildMonthlyIncomeDetail({
      hasMonthFlowData: true,
      marginIncomeSource: "confirmed",
    }) === "Confirmados en Notas" &&
    buildMonthlyIncomeDetail({
      hasMonthFlowData: true,
      marginIncomeSource: "estimated",
    }) === "Sueldo base de Configuración" &&
    buildMonthlyIncomeDetail({
      hasMonthFlowData: true,
      marginIncomeSource: "none",
    }) === "Sin ingresos cargados",
  "income detail should clarify whether monthly income comes from Notes or Configuración",
);

const mixedExpensesSummary = buildMonthlyExpensesSummary({
  hasMonthFlowData: true,
  analysis: { monthlyExpenses: 1_100, fixedExpensesOutsideNotes: 600 },
  margin: { debtMonthlyPayments: 200, monthlyBurnRate: 1_300 },
});
assert(
  mixedExpensesSummary.amount === 1_300 &&
    mixedExpensesSummary.notesAmount === 500 &&
    mixedExpensesSummary.pendingFixedAmount === 600 &&
    mixedExpensesSummary.debtPaymentsAmount === 200 &&
    mixedExpensesSummary.detail?.replaceAll("\u00a0", " ") ===
      "US$ 500,00 en Notas + US$ 600,00 fijos sin anotar + US$ 200,00 cuotas",
  "Gastos del mes should reconcile total burn rate and break down Notes, pending fixed expenses, and debt cuotas",
);

assert(
  buildMonthlyExpensesSummary({
    hasMonthFlowData: true,
    analysis: { monthlyExpenses: 600, fixedExpensesOutsideNotes: 600 },
    margin: { debtMonthlyPayments: 0, monthlyBurnRate: 600 },
  }).detail === "Fijos activos sin anotar en Notas" &&
    buildMonthlyExpensesSummary({
      hasMonthFlowData: true,
      analysis: { monthlyExpenses: 420, fixedExpensesOutsideNotes: 0 },
      margin: { debtMonthlyPayments: 0, monthlyBurnRate: 420 },
    }).detail === "Anotados en Notas",
  "single-source monthly expenses should show a concise human explanation",
);

assert(
  buildAvailableMonthlyDetail({
    hasMonthFlowData: true,
    availableMonthlyMargin: 700,
  }) === "Ingresos menos gastos del mes (antes de invertir)" &&
    buildAvailableMonthlyDetail({
      hasMonthFlowData: true,
      availableMonthlyMargin: 0,
    }) === "Ingresos iguales a los gastos del mes" &&
    buildAvailableMonthlyDetail({
      hasMonthFlowData: true,
      availableMonthlyMargin: -120,
    }) === "Faltante tras restar gastos del mes",
  "Disponible del mes detail should explain positive, balanced, and deficit outcomes in plain Spanish",
);

const partialInvestmentUsage = buildAvailableMarginUsage({
  hasMonthFlowData: true,
  availableMonthlyMargin: 1_200,
  investmentAmount: 500,
});
assert(
  partialInvestmentUsage.investmentDetail ===
    "Pasa a tu patrimonio (no se resta como gasto)" &&
    partialInvestmentUsage.remainingItem?.label === "Resto sin invertir" &&
    partialInvestmentUsage.remainingItem?.value.replaceAll("\u00a0", " ") ===
      "US$ 700,00",
  "available margin usage should connect realized investments with remaining uninvested balance",
);

const uninvestedUsage = buildAvailableMarginUsage({
  hasMonthFlowData: true,
  availableMonthlyMargin: 850,
  investmentAmount: 0,
});
assert(
  uninvestedUsage.investmentDetail === "Sin inversiones confirmadas este mes" &&
    uninvestedUsage.remainingItem?.label === "Libre para invertir o ahorrar" &&
    uninvestedUsage.remainingItem?.value.replaceAll("\u00a0", " ") ===
      "US$ 850,00",
  "available margin usage should show full unallocated amount when nothing was invested yet",
);

const reconciledPanelTx: MonthlyReviewTransaction[] = [
  { type: "ingreso", amount: 2_000, currency: "USD", date: "2026-07-02", intent: "real" },
  { type: "gasto", amount: 500, currency: "USD", date: "2026-07-05", category: "comida", intent: "real" },
  { type: "inversion", amount: 300, currency: "USD", date: "2026-07-10", intent: "real" },
  {
    type: "deuda",
    amount: 2_400,
    currency: "USD",
    date: "2026-06-10",
    intent: "real",
    debt: { monthlyMarginImpact: 200 },
  },
];
const reconciledFixed = [
  { name: "Alquiler", category: "vivienda", currency: "USD" as const, monthlyAmount: 600 },
];
const renderedPanelMarkup = renderToStaticMarkup(
  createElement(MonthlyReviewPanel, {
    analysis: analyzeMonthlyReview({
      today: new Date(2026, 6, 15),
      transactions: reconciledPanelTx,
      fixedExpenses: reconciledFixed,
    }),
    margin: analyzeFinancialMargin({
      today: new Date(2026, 6, 15),
      transactions: reconciledPanelTx,
      fixedExpenses: reconciledFixed,
    }),
    transactions: reconciledPanelTx,
  }),
).replaceAll("\u00a0", " ");
assert(
  renderedPanelMarkup.includes("Gastos del mes") &&
    renderedPanelMarkup.includes("Disponible del mes") &&
    renderedPanelMarkup.includes("US$ 2.000,00") &&
    renderedPanelMarkup.includes("US$ 1.300,00") &&
    renderedPanelMarkup.includes("US$ 700,00") &&
    renderedPanelMarkup.includes("Resto sin invertir") &&
    renderedPanelMarkup.includes("US$ 400,00") &&
    renderedPanelMarkup.includes('href="#configuracion-gastos"') &&
    renderedPanelMarkup.includes(">Gastos fijos</a>") &&
    renderedPanelMarkup.includes('href="#notas"') &&
    renderedPanelMarkup.includes(">Gastos variables</a>") &&
    renderedPanelMarkup.includes(
      "US$ 500,00 en Notas + US$ 600,00 fijos sin anotar + US$ 200,00 cuotas",
    ),
  "MonthlyReviewPanel should render a reconciled Ingresos - Gastos del mes = Disponible del mes summary with connected investment remainder",
);

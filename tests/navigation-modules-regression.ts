import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DashboardOverview } from "../src/components/libertad-dashboard/dashboard-overview";
import { analyzeFinancialMargin } from "../src/lib/finance";
import type { ConfirmedFinancialTransaction } from "../src/lib/financial-notes";
import {
  modules,
  primaryModules,
  secondaryModules,
} from "../src/components/libertad-dashboard/types";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

const secondaryModuleIds = secondaryModules.map((module) => String(module.id));
const secondaryModuleLabels = secondaryModules.map((module) => module.label);
const primaryModuleIds = primaryModules.map((module) => String(module.id));
const primaryModuleLabels = primaryModules.map((module) => module.label);
const moduleIds = modules.map((module) => String(module.id));
const moduleLabels = modules.map((module) => module.label);
const dashboardSource = readFileSync(
  "src/components/libertad-dashboard.tsx",
  "utf8",
);
const lazySectionsSource = readFileSync(
  "src/components/libertad-dashboard/lazy-sections.tsx",
  "utf8",
);
const monthlyReviewSource = readFileSync(
  "src/components/libertad-dashboard/monthly-review-panel.tsx",
  "utf8",
);
const financialHealthPanelsSource = readFileSync(
  "src/components/libertad-dashboard/financial-health-panels.tsx",
  "utf8",
);
const financialNotesSource = readFileSync(
  "src/components/financial-notes-module.tsx",
  "utf8",
);
const financialNotesDetectedSource = readFileSync(
  "src/components/financial-notes/detected-data-panel.tsx",
  "utf8",
);
const financialNotesUiSource =
  financialNotesSource + financialNotesDetectedSource;
assert(
  financialNotesDetectedSource.includes('FieldRow label="Destino"') &&
    financialNotesDetectedSource.includes("Elegí una inversión") &&
    financialNotesDetectedSource.includes(
      "Elegí dónde invertiste antes de confirmar",
    ),
  "notes should expose an investment destination and explain a missing destination",
);
assert(
  dashboardSource.includes('asset.assetClass !== "bot_especulacion"') &&
    dashboardSource.includes(
      "investmentDestinations={noteInvestmentDestinations}",
    ),
  "dashboard should pass visible investments to Notes without the bot",
);
assert(
  !financialNotesUiSource.includes("detectado(s)") &&
    !financialNotesUiSource.includes("guardado(s)"),
  "note list omits detected and saved counters",
);
assert(
  !financialNotesUiSource.includes("confianza") &&
    !financialNotesUiSource.includes("parserConfidenceTone"),
  "detected note cards omit parser confidence labels",
);
assert(
  financialNotesDetectedSource.includes(
    'aria-label="Qué significa impacto en libertad"',
  ) &&
    financialNotesDetectedSource.includes('role="tooltip"') &&
    financialNotesDetectedSource.includes("onMouseEnter") &&
    financialNotesDetectedSource.includes(
      "No significa que ese dinero se descuente ahora de tu patrimonio.",
    ),
  "freedom impact should explain its meaning on hover, focus, and click",
);
assert(
  lazySectionsSource.includes("dynamic(() =>") &&
    dashboardSource.includes(
      'from "@/components/libertad-dashboard/lazy-sections"',
    ) &&
    !dashboardSource.includes(
      'import { FinancialNotesModule } from "@/components/financial-notes-module"',
    ),
  "secondary modules should be loaded dynamically instead of entering the initial bundle",
);
assert(
  financialNotesSource.includes("NOTE_ANALYSIS_DEBOUNCE_MS") &&
    financialNotesSource.includes("scheduleNoteAnalysis") &&
    financialNotesDetectedSource.includes("aria-busy={busy}"),
  "note analysis should be debounced and expose a visible busy state",
);
assert(
  !financialNotesSource.includes("function DetectedDataPanel") &&
    financialNotesDetectedSource.includes("export function DetectedDataPanel"),
  "detected-data presentation should stay outside the note state controller",
);
const rootLayoutSource = readFileSync("src/app/layout.tsx", "utf8");

assert(
  /<body[\s\S]*suppressHydrationWarning/.test(rootLayoutSource),
  "root layout tolerates browser-extension attributes injected before hydration",
);
const monthlyClosurePanelPath =
  "src/components/libertad-dashboard/monthly-financial-closure-panel.tsx";
const monthlyClosureSource = existsSync(monthlyClosurePanelPath)
  ? readFileSync(monthlyClosurePanelPath, "utf8")
  : "";
const dashboardView =
  dashboardSource
    .split('{activeSection === "dashboard" ? (')[1]
    ?.split('{activeSection === "notas" ? (')[0] ?? "";
const libertadView =
  dashboardSource
    .split('activeSection === "palancas"')[1]
    ?.split('activeSection === "revision"')[0] ?? "";
const overviewProps = {
  showGettingStarted: false,
  netWorth: 1_000_000,
  investedCapital: 180_000,
  margin: analyzeFinancialMargin({
    transactions: [],
    today: new Date(2026, 11, 17),
    estimatedMonthlyIncome: 1000,
  }),
  progress: {
    freedomNumber: 900_000,
    freedomProgressPercent: 20,
  },
  transactions: [],
};
const overviewMarkup = renderToStaticMarkup(createElement(DashboardOverview, overviewProps));

assert(
  !secondaryModuleIds.includes("macro") && !secondaryModuleLabels.includes("Macro"),
  "advanced navigation should not include Macro",
);

assert(
  !moduleIds.includes("macro") && !moduleLabels.includes("Macro"),
  "application navigation should not expose Macro",
);

assert(
  !moduleIds.includes("decisiones") && !moduleLabels.includes("Decisiones"),
  "application navigation should not expose Decisions",
);

assert(
  !moduleIds.includes("deuda") && !moduleLabels.includes("Deuda"),
  "application navigation should not expose Debt",
);

assert(
  !dashboardSource.includes("DecisionModePanel") &&
    !dashboardSource.includes("DebtLoadPanel"),
  "dashboard should not render removed Decisions or Debt sections",
);

assert(
  primaryModuleIds.includes("revision") && primaryModuleLabels.includes("Revision"),
  "primary navigation should expose monthly review",
);

assert(
  !dashboardSource.includes("Revision financiera") &&
    !dashboardSource.includes("Cierre mensual y semana actual en un solo lugar") &&
    !dashboardSource.includes("El mes resume los datos confirmados"),
  "Revision should start directly with the monthly review content",
);

assert(
  !secondaryModuleIds.includes("revision") && !secondaryModuleLabels.includes("Revision"),
  "advanced navigation should not duplicate monthly review",
);

assert(
  secondaryModuleIds.includes("cartera") &&
    secondaryModuleLabels.includes("Inversiones") &&
    !secondaryModuleLabels.includes("Cartera"),
  "advanced navigation should expose Cartera as Inversiones",
);

assert(
  secondaryModuleIds.includes("negocios") &&
    secondaryModuleLabels.includes("Negocios propios"),
  "advanced navigation should expose owned businesses",
);

assert(
  !secondaryModuleIds.includes("semana") && !secondaryModuleLabels.includes("Semana"),
  "advanced navigation should keep weekly execution inside Revision",
);

assert(
  secondaryModuleIds.includes("palancas") &&
    secondaryModuleLabels.includes("Libertad") &&
    !secondaryModuleLabels.includes("Palancas"),
  "advanced navigation should expose the freedom plan as Libertad",
);

assert(
  dashboardView.includes("<DashboardOverview") &&
    overviewMarkup.includes("Patrimonio actual") &&
    overviewMarkup.includes('href="#notas"') &&
    overviewMarkup.includes('href="#configuracion-patrimonio"') &&
    overviewMarkup.includes('href="#revision-mes"') &&
    overviewMarkup.includes('href="#palancas-objetivo"') &&
    !overviewMarkup.includes("Número de libertad financiera"),
  "dashboard should prioritize current wealth without a next-steps sidebar",
);
assert(
  overviewMarkup.includes("diciembre de 2026") &&
    overviewMarkup.includes("Con el ingreso base de Configuración") &&
    overviewMarkup.includes("1.000.000") &&
    overviewMarkup.includes("20%") &&
    !overviewMarkup.includes("Progreso patrimonial") &&
    overviewMarkup.includes("Progreso hacia la libertad"),
  "overview should show the monthly margin, net worth amount and one freedom percentage",
);

const emptyMarkup = renderToStaticMarkup(createElement(DashboardOverview, {
  ...overviewProps,
  showGettingStarted: true,
  netWorth: null,
  investedCapital: null,
  margin: analyzeFinancialMargin({ transactions: [], today: new Date(2026, 11, 17) }),
}));
assert(
  emptyMarkup.includes('href="#configuracion-datos"') &&
    emptyMarkup.includes('href="#notas"') &&
    !emptyMarkup.includes("Progreso hacia la libertad"),
  "new accounts should see setup and Notes without placeholder metrics",
);

const deficitMargin = analyzeFinancialMargin({
  today: new Date(2026, 11, 17),
  estimatedMonthlyIncome: 1_500,
  fixedExpenses: [{ name: "Alquiler", category: "vivienda", currency: "USD", monthlyAmount: 254.75 }],
  transactions: [
    { type: "ingreso", intent: "real", date: "2026-12-10", amount: 200, currency: "USD" },
    { type: "gasto", intent: "real", date: "2026-12-16", amount: 27.25, currency: "USD" },
    { type: "deuda", intent: "real", date: "2026-11-10", amount: 300, currency: "USD", debt: { monthlyMarginImpact: 24 } },
  ],
});
assert(deficitMargin.availableMonthlyMargin === -106, "sample margin should reconcile to a USD 106 deficit");
const deficitMarkup = renderToStaticMarkup(createElement(DashboardOverview, {
  ...overviewProps,
  margin: deficitMargin,
})).replaceAll("\u00a0", " ");
assert(
  deficitMarkup.includes("<summary") &&
    deficitMarkup.includes("Ver cálculo del margen") &&
    deficitMarkup.includes("Ingresos de Notas") &&
    deficitMarkup.includes("+US$ 200") &&
    deficitMarkup.includes("-US$ 254,75") &&
    deficitMarkup.includes("-US$ 27,25") &&
    deficitMarkup.includes("Cuotas de deuda") &&
    deficitMarkup.includes("Margen disponible") &&
    deficitMarkup.includes("-US$ 24") &&
    deficitMarkup.includes("-US$ 106") &&
    deficitMarkup.includes("usa como referencia por separado"),
  "the detailed calculation should show each signed amount, the margin, and the excluded salary separately",
);
const expensesOnlyMarkup = renderToStaticMarkup(createElement(DashboardOverview, {
  ...overviewProps,
  margin: analyzeFinancialMargin({
    today: new Date(2026, 11, 17),
    transactions: [],
    fixedExpenses: [{ name: "Servicios", currency: "USD", monthlyAmount: 106 }],
  }),
})).replaceAll("\u00a0", " ");
assert(
  expensesOnlyMarkup.includes("Sin ingresos registrados") &&
    expensesOnlyMarkup.includes("-US$ 106") &&
    !expensesOnlyMarkup.includes("usa como referencia por separado"),
  "the breakdown should account for expenses even without income",
);

const movement: ConfirmedFinancialTransaction = {
  id: "expense",
  noteId: "note1",
  noteTitle: "Compra",
  confirmedAt: "2026-12-17T18:00:00Z",
  sourceText: "Compra en pesos",
  amount: 12.5,
  date: "2026-12-17",
  currency: "ARS",
  recurring: false,
  impulse: false,
  coreExpense: false,
  category: "comida",
  type: "gasto",
  intent: "real",
  confidence: "alta",
  freedomImpact: 0,
  money: { currency: "ARS", amount: 12.5, usdAmount: 0, conversionStatus: "missing" },
};
const activityMarkup = renderToStaticMarkup(createElement(DashboardOverview, {
  ...overviewProps,
  transactions: [
    { ...movement, id: "older", noteTitle: "Compras anteriores", date: "2025-12-17" },
    { ...movement, id: "ignored", noteTitle: "Ignorado", ignored: true },
    { ...movement, id: "draft", noteTitle: "Pendiente", intent: "intencion" },
    movement,
  ],
}));
assert(
  activityMarkup.includes('dateTime="2025-12-17"') &&
    activityMarkup.includes("−") && activityMarkup.includes("12,5") &&
    activityMarkup.indexOf('dateTime="2026-12-17"') < activityMarkup.indexOf('dateTime="2025-12-17"') &&
    !activityMarkup.includes("Ignorado") && !activityMarkup.includes("Pendiente"),
  "recent confirmed activity should keep original amounts and dates, including movements without a USD quote",
);

assert(
  libertadView.includes("Numero de libertad financiera") &&
    libertadView.includes("FireLeversPanel"),
  "Libertad should contain the detailed target and its levers",
);

assert(
  !monthlyReviewSource.includes("Senales del mes"),
  "monthly review should not render the removed monthly signals section",
);

assert(
  !dashboardSource.includes("LifestyleInflationPanel") &&
    !financialHealthPanelsSource.includes("LifestyleInflationPanel"),
  "Revision should not render or export a dedicated lifestyle inflation panel",
);

assert(
  dashboardSource.includes("MonthlyFinancialClosurePanel"),
  "monthly review should render the confirmed monthly closure flow",
);

assert(
  monthlyClosureSource.includes('type="month"') &&
    monthlyClosureSource.includes("Guardar borrador") &&
    monthlyClosureSource.includes("Cerrar mes") &&
    monthlyClosureSource.includes("Reabrir cierre"),
  "monthly closure should expose month selection and explicit lifecycle actions",
);

assert(
  monthlyClosureSource.includes("Comparacion con") &&
    monthlyClosureSource.includes("Patrimonio") &&
    monthlyClosureSource.includes("Capital invertido") &&
    monthlyClosureSource.includes("Deuda total"),
  "monthly closure should explain the historical comparison",
);

assert(
  financialNotesSource.includes("Fecha de los movimientos") &&
    financialNotesSource.includes("updateSelectedNoteMovementDate"),
  "notes should expose one visible movement date above the editor",
);

assert(
  financialNotesSource.includes(
    "const nextNote = createEmptyNote(selectedFolder);",
  ) &&
    financialNotesSource.includes("setSelectedNoteId(nextNote.id);"),
  "confirming a note should select a fresh empty note for the next capture",
);

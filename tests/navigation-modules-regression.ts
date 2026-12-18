import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ConfirmedMovementsPanel } from "../src/components/libertad-dashboard/confirmed-movements";
import { DashboardOverview } from "../src/components/libertad-dashboard/dashboard-overview";
import { MarginBreakdown } from "../src/components/libertad-dashboard/margin-breakdown";
import {
  UpcomingMilestoneEditor,
  validateMilestoneFormValues,
} from "../src/components/libertad-dashboard/upcoming-milestones";
import {
  analyzeFinancialMargin,
  analyzeWealthRoadmap,
  applyWealthMilestoneUpdate,
  DEFAULT_WEALTH_MILESTONES,
  isWealthMilestoneCustomized,
  restoreDefaultWealthMilestone,
} from "../src/lib/finance";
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
  roadmap: analyzeWealthRoadmap({
    netWorth: 1_000_000,
    investedCapital: 180_000,
    botOperationalCapital: 4_000,
    monthlyContribution: 500,
    annualReturnPercent: 7,
  }),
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
  !moduleIds.includes("semana") &&
    !moduleLabels.includes("Semana") &&
    !dashboardSource.includes("WeeklyExecutionPanel") &&
    !dashboardSource.includes('id: "semana"') &&
    !dashboardSource.includes('reviewSubsection === "semana"') &&
    !dashboardSource.includes("revision-semana-view") &&
    !lazySectionsSource.includes("WeeklyExecutionPanel"),
  "navigation and Revision should not expose or render the removed Semana section",
);

assert(
  !moduleIds.includes("margen") &&
    !moduleLabels.includes("Margen") &&
    !dashboardSource.includes("FinancialMarginPanel") &&
    !dashboardSource.includes('activeSection === "margen"') &&
    !lazySectionsSource.includes("FinancialMarginPanel") &&
    !financialHealthPanelsSource.includes("FinancialMarginPanel"),
  "navigation and dashboard should not expose or render the removed Margen section",
);

assert(
  !dashboardSource.includes("IncomeIncreasePanel") &&
    !dashboardSource.includes('id: "aumentos"') &&
    !dashboardSource.includes('policySubsection === "aumentos"') &&
    !lazySectionsSource.includes("IncomeIncreasePanel") &&
    !existsSync("src/components/libertad-dashboard/income-increase-panel.tsx"),
  "Politica should not expose or render the removed Aumentos subsection",
);

const revisionMesView =
  dashboardSource
    .split('id="revision-mes-view"')[1]
    ?.split('id="revision-movimientos-view"')[0] ?? "";
const revisionTabs =
  dashboardSource.split("const REVIEW_SUBSECTIONS = [")[1]?.split("] as const")[0] ?? "";
assert(
  revisionMesView.includes("<MonthlyReviewPanel") &&
    revisionMesView.includes("margin={financialMargin}") &&
    revisionMesView.includes("onNavigate={handleOverviewLink}") &&
    revisionTabs.includes('id: "mes"') &&
    revisionTabs.includes('id: "movimientos"') &&
    !revisionTabs.includes('id: "cierre"'),
  "Revision should preserve the monthly review and show only Mes and Movimientos in navigation",
);
assert(
  revisionMesView.includes('aria-controls="revision-cierre-view"') &&
    revisionMesView.includes('hidden={!viewingClosure}') &&
    revisionMesView.indexOf("Historial mensual") > revisionMesView.indexOf("<MonthlyReviewPanel") &&
    revisionMesView.includes("viewingClosure || hasOpenedClosureHistory") &&
    revisionMesView.includes("onClick={() => openClosureForMonth(monthKey)}") &&
    revisionMesView.includes("<MonthlyFinancialClosurePanel") &&
    revisionMesView.includes("onClose={handleCloseMonthlyClosure}") &&
    revisionMesView.includes("onSaveDraft={handleSaveMonthlyClosureDraft}") &&
    revisionMesView.includes("onReopen={handleReopenMonthlyClosure}") &&
    revisionMesView.includes("onRefresh={handleUpdateAutomaticClosure}"),
  "Monthly history should retain the closure controls and expose late movements in the monthly review",
);

assert(
  secondaryModuleIds.includes("palancas") &&
    secondaryModuleLabels.includes("Libertad") &&
    !secondaryModuleLabels.includes("Palancas"),
  "advanced navigation should expose the freedom plan as Libertad",
);

assert(
  dashboardView.includes("<DashboardOverview") &&
    dashboardView.includes("roadmap={wealthRoadmap}") &&
    overviewMarkup.includes("Patrimonio actual") &&
    overviewMarkup.includes('href="#notas"') &&
    overviewMarkup.includes('href="#configuracion-patrimonio"') &&
    overviewMarkup.includes('href="#revision-mes"') &&
    overviewMarkup.includes('href="#palancas-objetivo"') &&
    !overviewMarkup.includes("Número de libertad financiera"),
  "dashboard should prioritize current wealth without a next-steps sidebar",
);
const normalizedOverviewMarkup = overviewMarkup.replaceAll("\u00a0", " ");
assert(
  normalizedOverviewMarkup.includes("Disponible del mes") &&
    normalizedOverviewMarkup.includes("diciembre de 2026") &&
    normalizedOverviewMarkup.includes("Lo que te queda del mes antes de invertir") &&
    normalizedOverviewMarkup.includes("Con el ingreso base de Configuración") &&
    normalizedOverviewMarkup.includes("USD 1.000.000,00") &&
    normalizedOverviewMarkup.includes("USD 180.000,00") &&
    !normalizedOverviewMarkup.includes("Efectivo disponible") &&
    normalizedOverviewMarkup.includes("USD 180.000,00 de USD 900.000,00") &&
    normalizedOverviewMarkup.includes("20%") &&
    !normalizedOverviewMarkup.includes("Progreso patrimonial") &&
    normalizedOverviewMarkup.includes("Camino a la libertad financiera") &&
    !normalizedOverviewMarkup.includes("Progreso hacia la libertad") &&
    normalizedOverviewMarkup.includes('aria-label="Avance hacia la meta de libertad financiera" aria-valuenow="20" aria-valuetext="20%"') &&
    normalizedOverviewMarkup.includes('style="width:20%"'),
  "overview should show exact USD amounts, monthly margin, and a proportional freedom progress bar under one heading",
);

const upcomingMilestonesSource = readFileSync(
  "src/components/libertad-dashboard/upcoming-milestones.tsx",
  "utf8",
);
const dashboardOverviewSource = readFileSync(
  "src/components/libertad-dashboard/dashboard-overview.tsx",
  "utf8",
);
assert(
  !upcomingMilestonesSource.includes("weekly-roadmap-panel") &&
    !dashboardOverviewSource.includes("weekly-roadmap-panel"),
  "upcoming dashboard milestones must not eagerly pull the lazy Roadmap panel",
);
assert(
  normalizedOverviewMarkup.includes("Metas de ahorro") &&
    !normalizedOverviewMarkup.includes("Próximos hitos financieros") &&
    normalizedOverviewMarkup.includes("Bot 10K") &&
    normalizedOverviewMarkup.includes("33,3%") &&
    normalizedOverviewMarkup.includes('role="progressbar"') &&
    normalizedOverviewMarkup.includes('aria-valuenow="33.3"') &&
    normalizedOverviewMarkup.includes("USD 4.000,00 / USD 12.000,00") &&
    !normalizedOverviewMarkup.includes("Etapa 1") &&
    !normalizedOverviewMarkup.includes("Faltan US$") &&
    !normalizedOverviewMarkup.includes("Bot 50K") &&
    normalizedOverviewMarkup.indexOf("Metas de ahorro") <
      normalizedOverviewMarkup.indexOf("Últimos movimientos"),
  "overview should render a compact Metas de ahorro bar with exact USD current / target before recent movements",
);

const advancedRoadmapMarkup = renderToStaticMarkup(createElement(DashboardOverview, {
  ...overviewProps,
  roadmap: analyzeWealthRoadmap({
    netWorth: 200_000,
    investedCapital: 50_000,
    botOperationalCapital: 12_000,
    monthlyContribution: 500,
    annualReturnPercent: 7,
  }),
})).replaceAll("\u00a0", " ");
assert(
  !advancedRoadmapMarkup.includes("Bot 10K") &&
    advancedRoadmapMarkup.includes("Bot 50K") &&
    advancedRoadmapMarkup.includes("USD 12.000,00 / USD 50.000,00") &&
    !advancedRoadmapMarkup.includes("Primera casa Section 8"),
  "overview should skip reached milestones and show only the next one",
);

const propertyMilestoneMarkup = renderToStaticMarkup(createElement(DashboardOverview, {
  ...overviewProps,
  roadmap: analyzeWealthRoadmap({
    netWorth: 200_000,
    investedCapital: 50_000,
    botOperationalCapital: 50_000,
    monthlyContribution: 500,
    annualReturnPercent: 7,
  }),
})).replaceAll("\u00a0", " ");
assert(
  propertyMilestoneMarkup.includes("Primera casa Section 8") &&
    propertyMilestoneMarkup.includes("0 propiedades / 1 propiedad") &&
    !propertyMilestoneMarkup.includes("3 propiedades"),
  "overview should format property milestones with current / target",
);

const nearlyDoneMarkup = renderToStaticMarkup(createElement(DashboardOverview, {
  ...overviewProps,
  roadmap: analyzeWealthRoadmap({
    netWorth: 0,
    investedCapital: 0,
    botOperationalCapital: 11_996,
    monthlyContribution: 500,
    annualReturnPercent: 0,
  }),
})).replaceAll("\u00a0", " ");
assert(nearlyDoneMarkup.includes("99,9%") &&
    !nearlyDoneMarkup.includes('aria-valuenow="100"'),
  "unreached milestones should not round up to 100% while an amount is still missing",
);

const completedRoadmapMarkup = renderToStaticMarkup(createElement(DashboardOverview, {
  ...overviewProps,
  roadmap: analyzeWealthRoadmap({
    netWorth: 1_000_000,
    investedCapital: 500_000,
    botOperationalCapital: 50_000,
    section8PropertyCount: 1,
    positiveCashFlowPropertyCount: 5,
    monthlyContribution: 500,
    annualReturnPercent: 7,
  }),
}));
assert(
  completedRoadmapMarkup.includes("Todos los hitos alcanzados") &&
    completedRoadmapMarkup.includes("7 / 7") &&
    completedRoadmapMarkup.includes('aria-valuenow="100"'),
  "overview should show a completed 100% state once every roadmap milestone is reached",
);

const editableOverviewMarkup = renderToStaticMarkup(createElement(DashboardOverview, {
  ...overviewProps,
  onSaveMilestone: () => {},
  onRestoreMilestone: () => {},
}));
assert(
  editableOverviewMarkup.includes('aria-label="Editar Bot 10K"') &&
    editableOverviewMarkup.includes(">Editar</button>") &&
    dashboardView.includes("onSaveMilestone={handleSaveRoadmapMilestone}") &&
    dashboardView.includes("onRestoreMilestone={handleRestoreRoadmapMilestone}"),
  "overview should expose an edit button for the next milestone wired to dashboard persistence",
);

const completedEditableMarkup = renderToStaticMarkup(createElement(DashboardOverview, {
  ...overviewProps,
  roadmap: analyzeWealthRoadmap({
    netWorth: 1_000_000,
    investedCapital: 500_000,
    botOperationalCapital: 50_000,
    section8PropertyCount: 1,
    positiveCashFlowPropertyCount: 5,
    monthlyContribution: 500,
    annualReturnPercent: 7,
  }),
  onSaveMilestone: () => {},
}));
assert(
  !completedEditableMarkup.includes(">Editar</button>"),
  "completed roadmaps without a pending milestone should omit the dashboard edit button",
);

const autoEditorMarkup = renderToStaticMarkup(createElement(UpcomingMilestoneEditor, {
  milestone: overviewProps.roadmap.milestones[0],
  onSave: () => {},
  onCancel: () => {},
}));
assert(
  autoEditorMarkup.includes('name="milestone-label"') &&
    autoEditorMarkup.includes('name="milestone-basis"') &&
    autoEditorMarkup.includes('name="milestone-target"') &&
    !autoEditorMarkup.includes('name="milestone-current"') &&
    !autoEditorMarkup.includes(">Restaurar</button>"),
  "automatic milestone bases should hide the manual current input and restore button when unchanged",
);

const customManualMilestones = applyWealthMilestoneUpdate(
  DEFAULT_WEALTH_MILESTONES,
  "bot_10k",
  {
    label: "Fondo de reserva 5K",
    basis: "manual",
    targetAmount: 5_000,
    manualCurrentAmount: 1_500,
  },
);
assert(customManualMilestones !== undefined, "editing a default milestone should return custom milestones");
const updatedFirst = customManualMilestones[0];
assert(
  updatedFirst.label === "Fondo de reserva 5K" &&
    updatedFirst.basis === "manual" &&
    updatedFirst.targetAmount === 5_000 &&
    updatedFirst.manualCurrentAmount === 1_500 &&
    updatedFirst.setupCostAmount === undefined &&
    updatedFirst.operationalTargetAmount === undefined &&
    updatedFirst.description === "" &&
    isWealthMilestoneCustomized(updatedFirst),
  "editing a default milestone should clear stale bot breakdown/description and mark it customized",
);
const customRoadmap = analyzeWealthRoadmap({
  netWorth: 2_000,
  investedCapital: 250,
  botOperationalCapital: 0,
  monthlyContribution: 500,
  annualReturnPercent: 7,
  milestones: customManualMilestones,
});
assert(
  customRoadmap.milestones[0].currentValue === 1_500 &&
    customRoadmap.milestones[0].progressPercentage === 30 &&
    customRoadmap.milestones[0].status === "in_progress",
  "manual milestone basis should calculate progress from manualCurrentAmount without touching net worth",
);
const manualEditorMarkup = renderToStaticMarkup(createElement(UpcomingMilestoneEditor, {
  milestone: customRoadmap.milestones[0],
  onSave: () => {},
  onCancel: () => {},
  onRestore: () => {},
}));
assert(
  manualEditorMarkup.includes('name="milestone-current"') &&
    manualEditorMarkup.includes("No modifica tu patrimonio ni tus inversiones") &&
    manualEditorMarkup.includes(">Restaurar</button>"),
  "manual customized milestones should show the manual current input, disclaimer, and restore button",
);

const restoredMilestones = restoreDefaultWealthMilestone(customManualMilestones, "bot_10k");
assert(
  restoredMilestones === undefined,
  "restoring the only customized milestone should collapse back to default undefined",
);

assert(
  validateMilestoneFormValues({ label: "   ", basis: "net_worth", targetAmount: "5000", currentAmount: "0" }).ok === false &&
    validateMilestoneFormValues({ label: "Meta", basis: "net_worth", targetAmount: "0", currentAmount: "0" }).ok === false &&
    validateMilestoneFormValues({ label: "Casa", basis: "section8_property_count", targetAmount: "1.5", currentAmount: "0" }).ok === false &&
    validateMilestoneFormValues({ label: "Fondo", basis: "manual", targetAmount: "1000", currentAmount: "-10" }).ok === false,
  "milestone form validation should reject blank names, non-positive targets, fractional properties, and negative manual amounts",
);
const validManualDraft = validateMilestoneFormValues({
  label: "  Fondo  ",
  basis: "manual",
  targetAmount: "1000",
  currentAmount: "",
});
assert(
  validManualDraft.ok &&
    validManualDraft.draft.label === "Fondo" &&
    validManualDraft.draft.manualCurrentAmount === 0,
  "milestone form validation should trim labels and default blank manual current amounts to 0",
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
    !emptyMarkup.includes("Progreso hacia la libertad") &&
    !emptyMarkup.includes("Metas de ahorro") && !emptyMarkup.includes("Próximos hitos financieros"),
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
const deficitBreakdownMarkup = renderToStaticMarkup(createElement(MarginBreakdown, {
  analysis: deficitMargin,
})).replaceAll("\u00a0", " ");
assert(
  !deficitMarkup.includes("Ver cálculo del margen") &&
    !deficitMarkup.includes("<details") &&
    deficitMarkup.includes('href="#revision-mes"') &&
    /text-red-800[^>]*>-USD 106,00<\/p>/.test(deficitMarkup),
  "dashboard overview should omit the inline margin breakdown disclosure and render negative margin with exact USD code in red",
);
assert(
  deficitBreakdownMarkup.includes("Ingresos de Notas") &&
    deficitBreakdownMarkup.includes('href="#configuracion-gastos"') &&
    deficitBreakdownMarkup.includes(">Gastos fijos</a>") &&
    deficitBreakdownMarkup.includes('href="#notas"') &&
    deficitBreakdownMarkup.includes(">Gastos variables</a>") &&
    deficitBreakdownMarkup.includes("+US$ 200") &&
    deficitBreakdownMarkup.includes("-US$ 254,75") &&
    deficitBreakdownMarkup.includes("-US$ 27,25") &&
    deficitBreakdownMarkup.includes("Cuotas de deuda") &&
    deficitBreakdownMarkup.includes("Disponible del mes") &&
    !deficitBreakdownMarkup.includes("Margen mensual proyectado") &&
    deficitBreakdownMarkup.includes("-US$ 24") &&
    deficitBreakdownMarkup.includes("-US$ 106") &&
    deficitBreakdownMarkup.includes("usa como referencia por separado"),
  "the shared MarginBreakdown component should show each signed amount, the margin, the fixed-expenses link, and the excluded salary separately",
);
assert(
  /text-emerald-800[^>]*>USD 1\.000,00<\/p>/.test(normalizedOverviewMarkup),
  "positive monthly margin on the dashboard should render in emerald with exact USD code",
);
const zeroMarginMarkup = renderToStaticMarkup(createElement(DashboardOverview, {
  ...overviewProps,
  margin: analyzeFinancialMargin({
    today: new Date(2026, 11, 17),
    estimatedMonthlyIncome: 100,
    fixedExpenses: [{ name: "Internet", currency: "USD", monthlyAmount: 100 }],
    transactions: [],
  }),
})).replaceAll("\u00a0", " ");
assert(
  /text-stone-950[^>]*>USD 0,00<\/p>/.test(zeroMarginMarkup),
  "zero monthly margin on the dashboard should stay neutral with two decimals",
);
const expensesOnlyBreakdownMarkup = renderToStaticMarkup(createElement(MarginBreakdown, {
  analysis: analyzeFinancialMargin({
    today: new Date(2026, 11, 17),
    transactions: [],
    fixedExpenses: [{ name: "Servicios", currency: "USD", monthlyAmount: 106 }],
  }),
})).replaceAll("\u00a0", " ");
assert(
  expensesOnlyBreakdownMarkup.includes("Sin ingresos registrados") &&
    expensesOnlyBreakdownMarkup.includes("-US$ 106") &&
    !expensesOnlyBreakdownMarkup.includes("usa como referencia por separado"),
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
    activityMarkup.replaceAll("\u00a0", " ").includes("−ARS 12,50") &&
    activityMarkup.indexOf('dateTime="2026-12-17"') < activityMarkup.indexOf('dateTime="2025-12-17"') &&
    activityMarkup.includes('href="#revision-movimientos"') &&
    activityMarkup.includes(">Ver todos</a>") &&
    !activityMarkup.includes("Ignorado") && !activityMarkup.includes("Pendiente"),
  "recent confirmed activity should keep original amounts and dates, including movements without a USD quote, and link to all movements",
);
assert(
  !overviewMarkup.includes('href="#revision-movimientos"'),
  "overview should omit the view-all movements link when there are no confirmed movements",
);
const multiCurrencyMarkup = renderToStaticMarkup(createElement(DashboardOverview, {
  ...overviewProps,
  transactions: [
    { ...movement, id: "uyu-tx", noteTitle: "Café", amount: 250, currency: "UYU", type: "gasto", date: "2026-12-16" },
    { ...movement, id: "usd-tx", noteTitle: "Sueldo", amount: 45.5, currency: "USD", type: "ingreso", date: "2026-12-17" },
  ],
})).replaceAll("\u00a0", " ");
assert(
  multiCurrencyMarkup.includes("−UYU 250,00") &&
    multiCurrencyMarkup.includes("+USD 45,50") &&
    !multiCurrencyMarkup.includes("−$ 250"),
  "dashboard movements should format two decimals and clearly distinguish UYU from USD using currency codes",
);

const fiveMovements: ConfirmedFinancialTransaction[] = [
  { ...movement, id: "m1", noteTitle: "Cuarto movimiento", date: "2026-12-10" },
  { ...movement, id: "m2", noteTitle: "Tercer movimiento", date: "2026-12-12" },
  { ...movement, id: "m3", noteTitle: "Segundo movimiento", date: "2026-12-15" },
  { ...movement, id: "m4", noteTitle: "Primer movimiento", date: "2026-12-17" },
  { ...movement, id: "m-ignored", noteTitle: "Ignorado extra", date: "2026-12-18", ignored: true },
];
const cappedMovementsMarkup = renderToStaticMarkup(createElement(DashboardOverview, {
  ...overviewProps,
  transactions: fiveMovements,
}));
assert(
  cappedMovementsMarkup.includes("Primer movimiento") &&
    cappedMovementsMarkup.includes("Segundo movimiento") &&
    cappedMovementsMarkup.includes("Tercer movimiento") &&
    !cappedMovementsMarkup.includes("Cuarto movimiento") &&
    cappedMovementsMarkup.includes('aria-label="Ver todos los movimientos"') &&
    cappedMovementsMarkup.includes('href="#revision-movimientos"'),
  "overview should display only the 3 latest confirmed movements alongside a Ver todos link",
);

const allMovementsMarkup = renderToStaticMarkup(createElement(ConfirmedMovementsPanel, {
  transactions: fiveMovements,
}));
assert(
  allMovementsMarkup.includes("4 movimientos confirmados") &&
    allMovementsMarkup.includes("Primer movimiento") &&
    allMovementsMarkup.includes("Cuarto movimiento") &&
    allMovementsMarkup.indexOf("Primer movimiento") < allMovementsMarkup.indexOf("Cuarto movimiento") &&
    !allMovementsMarkup.includes("Ignorado extra") &&
    allMovementsMarkup.includes('href="#notas"'),
  "all movements panel should list every confirmed real movement newest-first",
);
const revisionMovementsView =
  dashboardSource
    .split('id="revision-movimientos-view"')[1]
    ?.split("</div>")[0] ?? "";
assert(
  dashboardSource.includes('reviewSubsection === "movimientos"') &&
    revisionMovementsView.includes("<ConfirmedMovementsPanel") &&
    revisionMovementsView.includes("transactions={allConfirmedTransactions}"),
  "Revision should expose the Movimientos subsection with all confirmed transactions",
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

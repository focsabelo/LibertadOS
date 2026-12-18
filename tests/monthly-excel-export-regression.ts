import { readFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";
import {
  buildMonthlyExcelReport,
  createMonthlyExcelBuffer,
} from "../src/lib/monthly-excel-export";
import type { ConfirmedFinancialTransaction } from "../src/lib/financial-notes";
import type { MonthlyFinancialClosure } from "../src/lib/monthly-financial-closures";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
}

const closure: MonthlyFinancialClosure = {
  monthKey: "2026-06",
  status: "closed",
  version: 2,
  sourceTransactionCutoff: "2026-07-01T10:00:00.000Z",
  summary: {
    baseMonthlyIncome: 2_000,
    extraIncome: 1_000,
    monthlyIncome: 3_000,
    monthlyExpenses: 100,
    monthlyResult: 2_700,
    savingRate: 90,
    investmentAmount: 500,
    debtAdded: 200,
    debtBalance: 200,
    netWorth: 20_000,
    investedCapital: 12_000,
    freedomNumber: 300_000,
    freedomProgressPercent: 4,
  },
  wealthSnapshot: [],
  portfolioSnapshot: [],
  businessesSnapshot: [],
  note: "Buen mes, sin aumentar el gasto base.",
};

const baseTransaction: ConfirmedFinancialTransaction = {
  id: "base-transaction",
  type: "gasto",
  amount: 1,
  currency: "USD",
  category: "otros",
  date: "2026-06-01",
  recurring: false,
  impulse: false,
  coreExpense: false,
  intent: "real",
  confidence: "alta",
  ignored: false,
  freedomImpact: 0,
  sourceText: "Movimiento base",
  money: {
    amount: 1,
    currency: "USD",
    usdAmount: 1,
    conversionStatus: "exact",
  },
  confirmedAt: "2026-06-20T12:02:00.000Z",
  noteId: "note-1",
  noteTitle: "Movimientos de junio",
};

function transaction(
  overrides: Partial<ConfirmedFinancialTransaction>,
): ConfirmedFinancialTransaction {
  return { ...baseTransaction, ...overrides };
}

const installmentReport = buildMonthlyExcelReport({
  monthKey: closure.monthKey,
  closure: { ...closure, summary: { ...closure.summary, priorDebtPayments: 50, monthlyResult: 2650 } },
  transactions: [],
}).sheets[0];
assertEqual(installmentReport.rows[0]["Egresos del mes"], 350, "Include previous installments once");
assertEqual(installmentReport.detailRows?.find((row) => row.Métrica === "Cuotas de deudas anteriores")?.Valor, 50, "Distinguish previous installments");

const fixedCostReport = buildMonthlyExcelReport({
  monthKey: closure.monthKey,
  closure: {
    ...closure,
    summary: {
      ...closure.summary,
      extraIncome: 0,
      monthlyIncome: 2000,
      monthlyExpenses: 104,
      fixedExpensesOutsideNotes: 92,
      monthlyResult: 1896,
      debtAdded: 0,
      investmentAmount: 0,
    },
  },
  transactions: [
    transaction({
      amount: 12,
      money: { amount: 12, currency: "USD", usdAmount: 12, conversionStatus: "exact" },
    }),
  ],
});
const fixedSummary = fixedCostReport.sheets.find((sheet) => sheet.name === "Resumen");
assertEqual(fixedSummary?.rows[0]["Egresos del mes"], 104, "the total includes the configured costs");
assertEqual(fixedSummary?.detailRows?.find((row) => row.Métrica === "Fijos incluidos sin pago en Notas")?.Valor, 92, "show the saved subtotal");
assertEqual(fixedSummary?.detailRows?.some((row) => row.Métrica === "Revisar movimientos"), false, "configured costs reconcile without inventing movements");
assertEqual(fixedCostReport.sheets.find((sheet) => sheet.name === "Movimientos")?.rows.length, 1, "include only confirmed movements in detail");

const report = buildMonthlyExcelReport({
  monthKey: "2026-06",
  closure,
  transactions: [
    transaction({ id: "late", confirmedAt: "2026-07-02T12:00:00Z" }),
    transaction({
      id: "expense-1",
      type: "gasto",
      amount: 4_000,
      currency: "UYU",
      category: "comida",
      date: "2026-06-10",
      impulse: true,
      money: {
        amount: 4_000,
        currency: "UYU",
        usdAmount: 100,
        conversionStatus: "exact",
      },
      freedomImpactUsd: 30_000,
      sourceText: "Gasté 4000 en una cena impulsiva",
      antiErrorReview: {
        applies: true,
        riskLevel: "medio",
        detectedEnemies: [],
        signals: ["Impulso emocional"],
        checklist: [],
        monthlyCost: 100,
        annualCost: 1_200,
        fireImpact: 30_000,
        investmentAlternative: 4_000,
        suggestedAction: "revisar",
      },
    }),
    transaction({
      id: "income-1",
      type: "ingreso",
      amount: 1_000,
      category: "trabajo",
      date: "2026-06-15",
      money: {
        amount: 1_000,
        currency: "USD",
        usdAmount: 1_000,
        conversionStatus: "exact",
      },
      sourceText: "Cobré 1000 por un proyecto",
    }),
    transaction({
      id: "ignored-1",
      type: "gasto",
      amount: 50,
      category: "otros",
      date: "2026-06-18",
      ignored: true,
      money: {
        amount: 50,
        currency: "USD",
        usdAmount: 50,
        conversionStatus: "exact",
      },
      sourceText: "Movimiento ignorado",
    }),
    transaction({
      id: "intention-1",
      type: "gasto",
      amount: 500,
      category: "tecnología",
      date: "2026-06-20",
      intent: "intencion",
      money: {
        amount: 500,
        currency: "USD",
        usdAmount: 500,
        conversionStatus: "exact",
      },
      sourceText: "Quiero gastar 500 en un celular",
    }),
    transaction({
      id: "other-month-1",
      type: "gasto",
      amount: 80,
      category: "transporte",
      date: "2026-05-31",
      money: {
        amount: 80,
        currency: "USD",
        usdAmount: 80,
        conversionStatus: "exact",
      },
      sourceText: "Taxi de mayo",
    }),
  ],
});

assertEqual(
  report.fileName,
  "libertad-os-2026-06.xlsx",
  "the file name should identify the exported month",
);
assertEqual(
  report.sheets.map((sheet) => sheet.name).join(","),
  "Resumen,Movimientos,Impulsos",
  "the workbook should omit category analysis",
);

const missingDetail = buildMonthlyExcelReport({ monthKey: closure.monthKey, closure, transactions: [] });
assert(missingDetail.sheets[0].detailRows?.some((row) => row.Métrica === "Revisar movimientos"),
  "Warn when historical movements are no longer available");
const movements = report.sheets.find((sheet) => sheet.name === "Movimientos");
const impulses = report.sheets.find((sheet) => sheet.name === "Impulsos");
const summary = report.sheets.find((sheet) => sheet.name === "Resumen");

assert(summary && movements && impulses, "the monthly summary and detail sheets should exist");
assertEqual(
  summary.headers.join(","),
  "Mes,Lo que entró,Egresos del mes,Resultado del mes,Tasa de ahorro",
  "the summary should lead with a compact monthly flow",
);
assertEqual(
  summary.rows[0]["Mes"],
  "2026-06",
  "the monthly flow should identify the selected month",
);
assertEqual(
  summary.rows[0]["Lo que entró"],
  3_000,
  "the monthly flow should show total income",
);
assertEqual(
  summary.rows[0]["Egresos del mes"],
  300,
  "the monthly flow should combine expenses and debt pressure",
);
assertEqual(
  summary.rows[0]["Resultado del mes"],
  2_700,
  "the monthly flow should preserve the confirmed monthly result",
);
assertEqual(
  summary.rows[0]["Tasa de ahorro"],
  90,
  "the monthly flow should preserve the confirmed saving rate",
);
assert(
  "detailRows" in summary && Array.isArray(summary.detailRows),
  "the summary should retain a separate financial detail section",
);
const summaryDetails = summary.detailRows as Array<
  Record<string, string | number | boolean>
>;
assertEqual(summaryDetails.find((row) => row.Métrica === "Progreso hacia la libertad")?.Valor, 4, "export invested progress");
assertEqual(summaryDetails.some((row) => row.Métrica === "Progreso patrimonial"), false, "omit patrimonial progress from Excel");
assertEqual(
  summaryDetails.find((row) => row.Métrica === "Ingreso base")?.Valor,
  2_000,
  "the financial detail should preserve the base income",
);
assertEqual(
  summaryDetails.find((row) => row.Métrica === "Inversión del mes")?.Valor,
  500,
  "investments should stay separate from monthly outflows",
);
assertEqual(
  summaryDetails.find((row) => row.Métrica === "Patrimonio al cierre")?.Valor,
  20_000,
  "the financial detail should preserve closing net worth",
);
assertEqual(
  summaryDetails.find((row) => row.Métrica === "Nota del mes")?.Valor,
  "Buen mes, sin aumentar el gasto base.",
  "the financial detail should preserve the monthly note",
);
assert(
  !movements.headers.includes("Categoría") &&
    !impulses.headers.includes("Categoría"),
  "category columns should not appear in the Excel export",
);
assertEqual(
  movements.rows.length,
  2,
  "only real, non-ignored, confirmed movements from the selected month should export",
);
assertEqual(
  movements.rows[0]["Texto original"],
  "Gasté 4000 en una cena impulsiva",
  "the original note text should remain traceable",
);
assertEqual(
  movements.rows[0]["Monto USD"],
  100,
  "the exported movement should preserve its USD analysis amount",
);
assertEqual(impulses.rows.length, 1, "only reviewed or impulsive purchases should appear");
assertEqual(
  impulses.rows[0]["Señales"],
  "Impulso emocional",
  "the impulse review signals should remain visible",
);

assert(
  typeof createMonthlyExcelBuffer === "function",
  "the report model should be serializable as a real XLSX workbook",
);

const closurePanelSource = readFileSync(
  "src/components/libertad-dashboard/monthly-financial-closure-panel.tsx",
  "utf8",
);
const dashboardSource = readFileSync(
  "src/components/libertad-dashboard.tsx",
  "utf8",
);

assert(
  closurePanelSource.includes("Exportar Excel") &&
    closurePanelSource.includes("downloadMonthlyExcelReport") &&
    closurePanelSource.includes("buildMonthlyExcelReport") &&
    closurePanelSource.includes("transactions: ConfirmedFinancialTransaction[]"),
  "the monthly closure should expose a confirmed-transaction Excel download",
);
assert(
  dashboardSource.includes("transactions={confirmedTransactions}"),
  "the closure export should receive the confirmed transaction source",
);

void verifyWorkbook().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});

async function verifyWorkbook() {
  const buffer = await createMonthlyExcelBuffer(report);
  assert(buffer.byteLength > 4, "the generated workbook should not be empty");
  assertEqual(buffer[0], 0x50, "an XLSX file should start with a ZIP signature");
  assertEqual(buffer[1], 0x4b, "an XLSX file should start with a ZIP signature");

  const files = unzipSync(buffer) as Record<string, Uint8Array>;
  const workbookXml = strFromU8(files["xl/workbook.xml"]);
  const sharedStringsXml = strFromU8(files["xl/sharedStrings.xml"]);

  assert(
    Boolean(files["[Content_Types].xml"]) &&
      Boolean(files["xl/worksheets/sheet1.xml"]) &&
      Boolean(files["xl/worksheets/sheet3.xml"]) &&
      !files["xl/worksheets/sheet4.xml"],
    "the XLSX archive should contain its required workbook parts",
  );
  assert(
    workbookXml.includes('name="Resumen"') &&
      workbookXml.includes('name="Movimientos"') &&
      workbookXml.includes('name="Impulsos"') &&
      !workbookXml.includes('name="Categorías"'),
    "the workbook XML should register the three category-free sheets",
  );
  assert(
    sharedStringsXml.includes("Lo que entró") &&
      sharedStringsXml.includes("Gasté 4000 en una cena impulsiva") &&
      !sharedStringsXml.includes(">Categoría<"),
    "the XLSX should preserve note text without category headers",
  );

  console.log("Monthly Excel export regression checks passed.");
}

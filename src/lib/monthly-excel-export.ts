import type { ConfirmedFinancialTransaction } from "./financial-notes";
import { isRealTransaction, toMonthKey } from "./finance";
import type { MonthlyFinancialClosure } from "./monthly-financial-closures";
import type { Cell, SheetData } from "write-excel-file/universal";

export type MonthlyExcelCell = string | number | boolean;

export type MonthlyExcelSheet = {
  name: "Resumen" | "Movimientos" | "Impulsos";
  headers: string[];
  rows: Array<Record<string, MonthlyExcelCell>>;
};

export type MonthlyExcelReport = {
  fileName: string;
  sheets: MonthlyExcelSheet[];
};

export function buildMonthlyExcelReport({
  monthKey,
  closure,
  transactions,
}: {
  monthKey: string;
  closure: MonthlyFinancialClosure;
  transactions: ConfirmedFinancialTransaction[];
}): MonthlyExcelReport {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey)) {
    throw new Error("El mes del informe no es válido.");
  }

  const monthTransactions = transactions
    .filter(
      (transaction) =>
        isRealTransaction(transaction) &&
        transaction.intent === "real" &&
        toMonthKey(transaction.date) === monthKey,
    )
    .sort((left, right) =>
      `${left.date}-${left.confirmedAt}`.localeCompare(
        `${right.date}-${right.confirmedAt}`,
      ),
    );

  return {
    fileName: `libertad-os-${monthKey}.xlsx`,
    sheets: [
      {
        name: "Resumen",
        headers: ["Métrica", "Valor", "Unidad"],
        rows: buildSummaryRows(closure, monthTransactions.length),
      },
      {
        name: "Movimientos",
        headers: [
          "Fecha",
          "Tipo",
          "Descripción",
          "Monto original",
          "Moneda",
          "Monto USD",
          "Recurrente",
          "Impulso",
          "Impacto libertad USD",
          "Texto original",
          "Confirmado el",
        ],
        rows: monthTransactions.map(movementRow),
      },
      {
        name: "Impulsos",
        headers: [
          "Fecha",
          "Descripción",
          "Monto original",
          "Moneda",
          "Monto USD",
          "Señales",
          "Acción sugerida",
          "Texto original",
        ],
        rows: monthTransactions.filter(isImpulseReview).map(impulseRow),
      },
    ],
  };
}

export async function createMonthlyExcelBlob(report: MonthlyExcelReport) {
  const { default: writeExcelFile } = await import(
    "write-excel-file/universal"
  );

  const sheets = report.sheets.map((sheet) => ({
    data: toSheetData(sheet),
    sheet: sheet.name,
    stickyRowsCount: 1,
    columns: sheet.headers.map((header) => ({
      width: columnWidth(sheet, header),
    })),
  }));

  return writeExcelFile(sheets, {
    fontFamily: "Arial",
    fontSize: 10,
  }).toBlob();
}

export async function createMonthlyExcelBuffer(report: MonthlyExcelReport) {
  const blob = await createMonthlyExcelBlob(report);
  return new Uint8Array(await blob.arrayBuffer());
}

export async function downloadMonthlyExcelReport(report: MonthlyExcelReport) {
  const blob = await createMonthlyExcelBlob(report);
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = objectUrl;
  link.download = report.fileName;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}

function toSheetData(sheet: MonthlyExcelSheet): SheetData {
  const header = sheet.headers.map(
    (value): Cell => ({
      value,
      fontWeight: "bold",
      backgroundColor: "#1C1917",
      textColor: "#FFFFFF",
      align: "center",
      height: 24,
    }),
  );
  const rows = sheet.rows.map((row) =>
    sheet.headers.map((headerName): Cell => {
      const value = row[headerName] ?? "";

      if (typeof value === "number") {
        return {
          value,
          format: "#,##0.00",
          align: "right",
        };
      }

      return {
        value,
        wrap: true,
        alignVertical: "top",
      };
    }),
  );

  return [header, ...rows];
}

function columnWidth(sheet: MonthlyExcelSheet, header: string) {
  const longestValue = sheet.rows.reduce((longest, row) => {
    const length = String(row[header] ?? "").length;
    return Math.max(longest, length);
  }, header.length);

  return Math.min(42, Math.max(12, longestValue + 2));
}

function buildSummaryRows(
  closure: MonthlyFinancialClosure,
  movementCount: number,
) {
  const summary = closure.summary;

  return [
    summaryRow("Mes", closure.monthKey, ""),
    summaryRow(
      "Estado del cierre",
      closure.status === "closed" ? "Cerrado" : "Borrador",
      "",
    ),
    summaryRow("Versión", closure.version, ""),
    summaryRow("Movimientos confirmados", movementCount, "registros"),
    summaryRow("Ingreso base", summary.baseMonthlyIncome, "USD"),
    summaryRow("Ingresos adicionales", summary.extraIncome, "USD"),
    summaryRow("Ingreso mensual", summary.monthlyIncome, "USD"),
    summaryRow("Gastos mensuales", summary.monthlyExpenses, "USD"),
    summaryRow("Resultado mensual", summary.monthlyResult, "USD"),
    summaryRow("Tasa de ahorro", summary.savingRate, "%"),
    summaryRow("Inversión del mes", summary.investmentAmount, "USD"),
    summaryRow("Nueva deuda", summary.debtAdded, "USD"),
    summaryRow("Deuda total", summary.debtBalance, "USD"),
    summaryRow("Patrimonio", summary.netWorth, "USD"),
    summaryRow("Capital invertido", summary.investedCapital, "USD"),
    summaryRow("Número de libertad", summary.freedomNumber, "USD"),
    summaryRow("Progreso hacia libertad", summary.freedomProgressPercent, "%"),
    summaryRow("Nota del mes", closure.note || "Sin nota", ""),
  ];
}

function summaryRow(metric: string, value: MonthlyExcelCell, unit: string) {
  return { Métrica: metric, Valor: value, Unidad: unit };
}

function movementRow(transaction: ConfirmedFinancialTransaction) {
  return {
    Fecha: transaction.date,
    Tipo: labelForType(transaction.type),
    Descripción: transaction.noteTitle || transaction.sourceText,
    "Monto original": roundToTwo(transaction.amount),
    Moneda: transaction.currency.toUpperCase(),
    "Monto USD": roundToTwo(transaction.money.usdAmount),
    Recurrente: transaction.recurring ? "Sí" : "No",
    Impulso: transaction.impulse ? "Sí" : "No",
    "Impacto libertad USD": roundToTwo(
      transaction.freedomImpactUsd ?? transaction.freedomImpact,
    ),
    "Texto original": transaction.sourceText,
    "Confirmado el": transaction.confirmedAt,
  };
}

function isImpulseReview(transaction: ConfirmedFinancialTransaction) {
  return (
    (transaction.type === "gasto" || transaction.type === "deuda") &&
    (transaction.impulse || transaction.antiErrorReview?.applies === true)
  );
}

function impulseRow(transaction: ConfirmedFinancialTransaction) {
  return {
    Fecha: transaction.date,
    Descripción: transaction.noteTitle || transaction.sourceText,
    "Monto original": roundToTwo(transaction.amount),
    Moneda: transaction.currency.toUpperCase(),
    "Monto USD": roundToTwo(transaction.money.usdAmount),
    Señales:
      transaction.antiErrorReview?.signals.join(" · ") ||
      "Marcado como impulso",
    "Acción sugerida":
      transaction.antiErrorReview?.suggestedAction || "revisar",
    "Texto original": transaction.sourceText,
  };
}

function labelForType(type: ConfirmedFinancialTransaction["type"]) {
  const labels: Record<ConfirmedFinancialTransaction["type"], string> = {
    gasto: "Gasto",
    ingreso: "Ingreso",
    inversion: "Inversión",
    ahorro: "Ahorro",
    deuda: "Deuda",
    decision: "Decisión",
  };

  return labels[type];
}

function roundToTwo(value: number) {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

import type { ConfirmedFinancialTransaction } from "./financial-notes";
import { analyzeMonthlyReview, isRealTransaction, toMonthKey } from "./finance";
import type { MonthlyFinancialClosure } from "./monthly-financial-closures";
import type { Cell, SheetData } from "write-excel-file/universal";

export type MonthlyExcelCell = string | number | boolean;

export type MonthlyExcelSheet = {
  name: "Resumen" | "Movimientos" | "Impulsos";
  headers: string[];
  rows: Array<Record<string, MonthlyExcelCell>>;
  detailRows?: Array<Record<string, MonthlyExcelCell>>;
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

  const cutoff = Date.parse(closure.sourceTransactionCutoff);
  if (monthKey !== closure.monthKey || !Number.isFinite(cutoff)) {
    throw new Error("El período o la fecha de corte del cierre no son válidos.");
  }
  const monthTransactions = transactions
    .filter(
      (transaction) =>
        isRealTransaction(transaction) &&
        transaction.intent === "real" &&
        Date.parse(transaction.confirmedAt) <= cutoff &&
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
        headers: [
          "Mes",
          "Lo que entró",
          "Egresos del mes",
          "Resultado del mes",
          "Tasa de ahorro",
        ],
        rows: buildSummaryRows(closure),
        detailRows: buildSummaryDetailRows(
          closure,
          monthTransactions,
        ),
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
    data:
      sheet.name === "Resumen"
        ? toSummarySheetData(sheet)
        : toSheetData(sheet),
    sheet: sheet.name,
    stickyRowsCount: sheet.name === "Resumen" ? 2 : 1,
    columns:
      sheet.name === "Resumen"
        ? [20, 18, 18, 20, 18].map((width) => ({ width }))
        : sheet.headers.map((header) => ({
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

function toSummarySheetData(sheet: MonthlyExcelSheet): SheetData {
  const flow = sheet.rows[0] ?? {};
  const result = Number(flow["Resultado del mes"] ?? 0);
  const title = `Resumen mensual · ${formatMonthLabel(String(flow.Mes ?? ""))}`;
  const titleRow: Cell[] = [
    {
      value: title,
      columnSpan: 5,
      fontSize: 14,
      fontWeight: "bold",
      backgroundColor: "#064E3B",
      textColor: "#FFFFFF",
      alignVertical: "center",
      height: 30,
    },
  ];
  const flowHeader = sheet.headers.map(
    (value): Cell => ({
      value,
      fontWeight: "bold",
      backgroundColor: "#1C1917",
      textColor: "#FFFFFF",
      align: "center",
      alignVertical: "center",
      wrap: true,
      height: 30,
    }),
  );
  const flowValues: Cell[] = sheet.headers.map((header) => {
    const value = flow[header] ?? "";
    const isSavingsRate = header === "Tasa de ahorro";
    const isResult = header === "Resultado del mes";

    return {
      value,
      format:
        typeof value === "number"
          ? isSavingsRate
            ? '0.00"%"'
            : "#,##0.00"
          : undefined,
      fontWeight: isResult ? "bold" : undefined,
      backgroundColor:
        isResult && result >= 0
          ? "#ECFDF5"
          : isResult
            ? "#FEF2F2"
            : "#FFFFFF",
      textColor:
        isResult && result >= 0
          ? "#065F46"
          : isResult
            ? "#991B1B"
            : "#1C1917",
      align: typeof value === "number" ? "right" : "center",
      alignVertical: "center",
      height: 26,
    };
  });
  const detailTitle: Cell[] = [
    {
      value: "Detalle financiero",
      columnSpan: 5,
      fontWeight: "bold",
      backgroundColor: "#E7E5E4",
      textColor: "#1C1917",
      height: 24,
      alignVertical: "center",
    },
  ];
  const detailHeader: Cell[] = [
    detailHeaderCell("Métrica"),
    detailHeaderCell("Valor"),
    detailHeaderCell("Unidad"),
  ];
  const detailRows = (sheet.detailRows ?? []).map((row): Cell[] => {
    const value = row.Valor ?? "";
    const unit = row.Unidad ?? "";

    return [
      { value: row.Métrica ?? "", fontWeight: "bold", textColor: "#44403C" },
      {
        value,
        format:
          typeof value === "number"
            ? unit === "%"
              ? '0.00"%"'
              : "#,##0.00"
            : undefined,
        align: typeof value === "number" ? "right" : "left",
        wrap: true,
      },
      { value: unit, textColor: "#78716C" },
    ];
  });

  return [
    titleRow,
    flowHeader,
    flowValues,
    [],
    detailTitle,
    detailHeader,
    ...detailRows,
  ];
}

function detailHeaderCell(value: string): Cell {
  return {
    value,
    fontWeight: "bold",
    backgroundColor: "#F5F5F4",
    textColor: "#44403C",
  };
}

function columnWidth(sheet: MonthlyExcelSheet, header: string) {
  const longestValue = sheet.rows.reduce((longest, row) => {
    const length = String(row[header] ?? "").length;
    return Math.max(longest, length);
  }, header.length);

  return Math.min(42, Math.max(12, longestValue + 2));
}

function buildSummaryRows(closure: MonthlyFinancialClosure) {
  const summary = closure.summary;

  return [
    {
      Mes: closure.monthKey,
      "Lo que entró": summary.monthlyIncome,
      "Egresos del mes": roundToTwo(
        summary.monthlyExpenses + summary.debtAdded + (summary.priorDebtPayments ?? 0),
      ),
      "Resultado del mes": summary.monthlyResult,
      "Tasa de ahorro": summary.savingRate,
    },
  ];
}

function buildSummaryDetailRows(
  closure: MonthlyFinancialClosure,
  movements: ConfirmedFinancialTransaction[],
) {
  const summary = closure.summary;
  const fixedExpensesOutsideNotes = summary.fixedExpensesOutsideNotes ?? 0;
  const [year, month] = closure.monthKey.split("-").map(Number);
  const detail = analyzeMonthlyReview({
    transactions: movements,
    today: new Date(year, month - 1, 1),
    confirmedMonthlyIncome: 0,
  });
  const matchesClosure = roundToTwo(detail.monthlyExpenses + fixedExpensesOutsideNotes) === summary.monthlyExpenses &&
    roundToTwo(summary.baseMonthlyIncome + detail.monthlyIncome) === summary.monthlyIncome &&
    detail.debtAdded === summary.debtAdded &&
    detail.investmentAmount === summary.investmentAmount;

  return [
    summaryDetailRow(
      "Estado del cierre",
      closure.status === "closed" ? "Cerrado" : "Borrador",
      "",
    ),
    summaryDetailRow("Versión", closure.version, ""),
    summaryDetailRow("Movimientos confirmados", movements.length, "registros"),
    ...(!matchesClosure ? [summaryDetailRow(
      "Revisar movimientos",
      "El detalle disponible difiere del resumen guardado al cierre.",
      "",
    )] : []),
    summaryDetailRow("Ingreso base", summary.baseMonthlyIncome, "USD"),
    summaryDetailRow("Ingresos adicionales", summary.extraIncome, "USD"),
    summaryDetailRow("Gastos mensuales", summary.monthlyExpenses, "USD"),
    ...(fixedExpensesOutsideNotes > 0 ? [
      summaryDetailRow("Fijos incluidos sin pago en Notas", fixedExpensesOutsideNotes, "USD"),
    ] : []),
    summaryDetailRow("Nueva deuda", summary.debtAdded, "USD"),
    ...(summary.priorDebtPayments
      ? [summaryDetailRow("Cuotas de deudas anteriores", summary.priorDebtPayments, "USD")]
      : []),
    summaryDetailRow("Inversión del mes", summary.investmentAmount, "USD"),
    summaryDetailRow("Deuda total", summary.debtBalance, "USD"),
    summaryDetailRow("Patrimonio al cierre", summary.netWorth, "USD"),
    summaryDetailRow("Capital invertido", summary.investedCapital, "USD"),
    summaryDetailRow("Número de libertad", summary.freedomNumber, "USD"),
    summaryDetailRow(
      "Progreso hacia la libertad",
      summary.freedomNumber > 0 ? summary.freedomProgressPercent : "Sin calcular",
      summary.freedomNumber > 0 ? "%" : "",
    ),
    summaryDetailRow("Nota del mes", closure.note || "Sin nota", ""),
  ];
}

function summaryDetailRow(
  metric: string,
  value: MonthlyExcelCell,
  unit: string,
) {
  return { Métrica: metric, Valor: value, Unidad: unit };
}

function formatMonthLabel(monthKey: string) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(monthKey);

  if (!match) {
    return monthKey;
  }

  const months = [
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
  ];

  return `${months[Number(match[2]) - 1]} ${match[1]}`;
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

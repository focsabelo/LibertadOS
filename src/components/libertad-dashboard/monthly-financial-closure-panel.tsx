"use client";

import { useMemo, useState } from "react";
import { currencyFormatter, formatCurrencyAmount } from "@/components/libertad-dashboard/formatting";
import { FreedomProgressSummary, MetricCard } from "@/components/libertad-dashboard/shared-components";
import { calculateFreedomProgressPercent } from "@/lib/finance";
import type { ConfirmedFinancialTransaction } from "@/lib/financial-notes";
import {
  buildMonthlyExcelReport,
  downloadMonthlyExcelReport,
} from "@/lib/monthly-excel-export";
import {
  closureMonthKey,
  compareMonthlyFinancialClosures,
  isMonthClosable,
  type MonthlyFinancialClosure,
  type MonthlyFinancialClosureSummary,
} from "@/lib/monthly-financial-closures";

type Props = {
  selectedMonthKey: string;
  generatedDraft: MonthlyFinancialClosure;
  hasMonthData: boolean;
  savedClosure?: MonthlyFinancialClosure;
  pendingAtCapture?: number;
  estimatedFixedConversion?: boolean;
  hasLateMovements?: boolean;
  previousClosure?: MonthlyFinancialClosure;
  transactions: ConfirmedFinancialTransaction[];
  busy: boolean;
  error: string;
  onMonthChange: (monthKey: string) => void;
  onSaveDraft: (closure: MonthlyFinancialClosure) => Promise<void>;
  onClose: (closure: MonthlyFinancialClosure) => Promise<void>;
  onReopen: (monthKey: string) => Promise<void>;
  onRefresh: (closure: MonthlyFinancialClosure) => Promise<void>;
};

type ConfirmationAction = "close" | "reopen" | "refresh" | null;

const editableFields: {
  key: keyof Pick<
    MonthlyFinancialClosureSummary,
    "baseMonthlyIncome" | "fixedExpensesOutsideNotes" | "netWorth" | "investedCapital" | "debtBalance"
  >;
  label: string;
  detail: string;
}[] = [
  {
    key: "fixedExpensesOutsideNotes",
    label: "Fijos sin pago en Notas",
    detail: "Ajustá los fijos de ese mes que no están incluidos en los movimientos confirmados.",
  },
  {
    key: "baseMonthlyIncome",
    label: "Ingreso base del mes",
    detail: "Opcional: se usa si no cargaste ingresos en Notas ese mes, o para sumar un monto aparte en el cierre.",
  },
  {
    key: "netWorth",
    label: "Patrimonio al cierre",
    detail: "Verificá los saldos al final del mes. Este valor solo afecta al cierre.",
  },
  {
    key: "investedCapital",
    label: "Capital invertido",
    detail: "Incluye la cartera efectiva usada en este cierre.",
  },
  {
    key: "debtBalance",
    label: "Deuda total",
    detail: "Suma de deudas patrimoniales, de negocios y confirmadas.",
  },
];

export function MonthlyFinancialClosurePanel({
  selectedMonthKey,
  generatedDraft,
  hasMonthData,
  savedClosure,
  pendingAtCapture = 0,
  estimatedFixedConversion,
  hasLateMovements,
  previousClosure,
  transactions,
  busy,
  error,
  onMonthChange,
  onSaveDraft,
  onClose,
  onReopen,
  onRefresh,
}: Props) {
  const sourceClosure = savedClosure ?? generatedDraft;
  const [editedClosure, setWorkingClosure] = useState<MonthlyFinancialClosure>();
  const workingClosure = editedClosure ?? sourceClosure;
  const installments = workingClosure.summary.debtAdded + (workingClosure.summary.priorDebtPayments ?? 0);
  const pendingFixed = workingClosure.summary.fixedExpensesOutsideNotes ?? 0;
  const expenseDetails = [
    pendingFixed > 0 && `${formatCurrencyAmount("USD", pendingFixed, 2)} de fijos sin pago en Notas`,
    installments > 0 && `${formatCurrencyAmount("USD", installments, 2)} de cuotas`,
  ].filter(Boolean).join(" y ");
  const [confirmationAction, setConfirmationAction] =
    useState<ConfirmationAction>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [manualEntryOpen, setManualEntryOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const reviewId = `monthly-closure-review-${selectedMonthKey}`;

  const isClosed = savedClosure?.status === "closed";
  const canClose = isMonthClosable(selectedMonthKey);
  const showClosureContent = hasMonthData || manualEntryOpen;
  const comparison = useMemo(
    () => compareMonthlyFinancialClosures(workingClosure, previousClosure),
    [previousClosure, workingClosure],
  );

  function updateSummary(
    key: (typeof editableFields)[number]["key"],
    rawValue: string,
  ) {
    const parsed = Number(rawValue) || 0;
    const value = key === "netWorth" ? parsed : Math.max(0, parsed);

    setWorkingClosure((edited) => {
      const current = edited ?? sourceClosure;
      const summary = { ...current.summary, [key]: value };

      if (key === "baseMonthlyIncome") {
        summary.monthlyIncome = roundToTwo(value + summary.extraIncome);
      }
      if (key === "fixedExpensesOutsideNotes") {
        summary.monthlyExpenses = roundToTwo(
          current.summary.monthlyExpenses - (current.summary.fixedExpensesOutsideNotes ?? 0) + value,
        );
      }
      if (key === "baseMonthlyIncome" || key === "fixedExpensesOutsideNotes") {
        summary.monthlyResult = roundToTwo(
          summary.monthlyIncome - summary.monthlyExpenses - summary.debtAdded - (summary.priorDebtPayments ?? 0),
        );
        summary.savingRate =
          summary.monthlyIncome > 0
            ? roundToTwo(
                (summary.monthlyResult / summary.monthlyIncome) * 100,
              )
            : 0;
      }

      return {
        ...current,
        summary: {
          ...summary,
          freedomProgressPercent: calculateFreedomProgressPercent(
            summary.investedCapital,
            summary.freedomNumber,
          ),
        },
      };
    });
  }

  async function confirmAction() {
    try {
      if (confirmationAction === "close") {
        await onClose(workingClosure);
      }

      if (confirmationAction === "reopen") {
        await onReopen(selectedMonthKey);
      }

      if (confirmationAction === "refresh") {
        await onRefresh(workingClosure);
      }

      setConfirmationAction(null);
    } catch {
      // The parent keeps the actionable persistence error visible inline.
    }
  }

  async function exportMonthlyExcel() {
    setExporting(true);
    setExportError("");

    try {
      await downloadMonthlyExcelReport(
        buildMonthlyExcelReport({
          monthKey: selectedMonthKey,
          closure: workingClosure,
          transactions,
        }),
      );
    } catch {
      setExportError(
        "No pudimos generar el Excel. Intentá nuevamente en unos segundos.",
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <section className="libertad-surface rounded-lg p-5 sm:p-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold text-stone-950">
              Cierre de {formatMonth(selectedMonthKey)}
            </h2>
            <span
              className={`inline-flex min-h-8 items-center rounded-md border px-2.5 text-sm font-semibold ${
                !showClosureContent
                  ? "border-stone-200 bg-stone-100 text-stone-700"
                  : isClosed
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-amber-200 bg-amber-50 text-amber-900"
              }`}
            >
              {!showClosureContent
                ? "Sin datos"
                : isClosed
                ? `Cerrado · version ${workingClosure.version}`
                : savedClosure
                  ? `Borrador · version ${workingClosure.version}`
                  : "Borrador generado"}
            </span>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            {workingClosure.automaticCapturedAt && isClosed
              ? `Cierre automático · datos registrados el ${formatDate(workingClosure.automaticCapturedAt)}`
              : workingClosure.closedAt
              ? `Confirmado ${formatDate(workingClosure.closedAt)}`
              : !showClosureContent
                ? "Sin actividad registrada"
                : "Todavia no forma parte del historial"}
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-end lg:w-auto">
          <label className="grid min-w-48 flex-1 gap-1 text-sm font-medium text-stone-700">
            Mes a revisar
            <input
              className="min-h-11 rounded-md border border-stone-300 bg-white px-3 text-stone-950 outline-none transition-colors focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
              max={closureMonthKey()}
              type="month"
              value={selectedMonthKey}
              onChange={(event) => {
                setExportError("");
                onMonthChange(event.target.value);
              }}
            />
          </label>
          <button
            className="min-h-11 rounded-md border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!showClosureContent || exporting}
            type="button"
            onClick={exportMonthlyExcel}
          >
            {exporting ? "Generando…" : "Exportar Excel"}
          </button>
        </div>
      </div>

      {isClosed && workingClosure.automaticCapturedAt ? (
        <div className="mt-3 grid gap-2 text-sm text-stone-600">
          {pendingAtCapture > 0 ? (
            <p>
              Al cierre había {pendingAtCapture} {pendingAtCapture === 1 ? "captura pendiente" : "capturas pendientes"}.
              {" "}<a className="font-semibold text-emerald-800 underline" href="#notas">Ir a Notas</a>
            </p>
          ) : null}
          {estimatedFixedConversion ? (
            <p>El cierre usó una cotización estimada para los gastos fijos en pesos.</p>
          ) : null}
          {hasLateMovements && confirmationAction !== "refresh" ? (
            <div className="flex flex-wrap items-center gap-2">
              <p>Hay movimientos confirmados después de este cierre.</p>
              <button
                className="min-h-11 rounded-md bg-emerald-800 px-3 font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                type="button"
                disabled={busy}
                onClick={() => setConfirmationAction("refresh")}
              >
                Actualizar cierre
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {showClosureContent ? (
        <>
      <div className="libertad-card-grid mt-4 grid gap-2">
        <MetricCard
          label="Patrimonio"
          value={currencyFormatter.format(workingClosure.summary.netWorth)}
          tone="blue"
        />
        <MetricCard
          label="Capital invertido"
          value={currencyFormatter.format(
            workingClosure.summary.investedCapital,
          )}
          tone="green"
        />
        <MetricCard
          label="Gastos del mes"
          value={formatCurrencyAmount("USD", workingClosure.summary.monthlyExpenses + installments, 2)}
          detail={expenseDetails ? `Incluye ${expenseDetails}.` : undefined}
        />
        <MetricCard
          label="Resultado del mes"
          value={formatCurrencyAmount("USD", workingClosure.summary.monthlyResult, 2)}
          tone={workingClosure.summary.monthlyResult >= 0 ? "green" : "red"}
        />
        <MetricCard
          label="Deuda total"
          value={currencyFormatter.format(
            workingClosure.summary.debtBalance,
          )}
          tone={workingClosure.summary.debtBalance > 0 ? "amber" : "neutral"}
        />
      </div>

      <div className="mt-4 border-t border-stone-200 pt-4">
        <FreedomProgressSummary
          freedomNumber={workingClosure.summary.freedomNumber}
          freedomProgressPercent={workingClosure.summary.freedomProgressPercent}
          investedCapital={workingClosure.summary.investedCapital}
        />
      </div>

      {!isClosed ? (
        <section className="mt-4 border-t border-stone-200 pt-4">
          <button
            aria-controls={reviewId}
            aria-expanded={reviewOpen}
            className="min-h-11 w-full rounded-md px-2 text-left text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            type="button"
            onClick={() => setReviewOpen((open) => !open)}
          >
            {reviewOpen
              ? "Ocultar datos del cierre"
              : "Revisar datos del cierre"}
          </button>
          {reviewOpen ? (
            <div
              className="mt-3 rounded-md bg-stone-50 p-4 sm:p-5"
              id={reviewId}
            >
              <div className="grid gap-4 md:grid-cols-2">
            {editableFields.map((field) => (
              <label key={field.key} className="grid gap-2">
                <span className="text-sm font-medium text-stone-800">
                  {field.label}
                </span>
                <input
                  className="min-h-11 rounded-md border border-stone-300 bg-white px-3 text-sm text-stone-950 outline-none transition-colors focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                  inputMode="decimal"
                  min={field.key === "netWorth" ? undefined : 0}
                  step="0.01"
                  type="number"
                  value={workingClosure.summary[field.key] ?? 0}
                  onChange={(event) =>
                    updateSummary(field.key, event.target.value)
                  }
                />
                <span className="text-xs leading-5 text-stone-500">
                  {field.detail}
                </span>
              </label>
            ))}
              </div>

              <label className="mt-4 grid gap-2">
            <span className="text-sm font-medium text-stone-800">
              Nota del mes
            </span>
            <textarea
              className="min-h-24 resize-y rounded-md border border-stone-300 bg-white px-3 py-2 text-sm leading-6 text-stone-950 outline-none transition-colors focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
              maxLength={600}
              placeholder="Qué cambió este mes o qué querés cuidar el próximo."
              value={workingClosure.note}
              onChange={(event) =>
                setWorkingClosure((current) => ({
                  ...(current ?? sourceClosure),
                  note: event.target.value,
                }))
              }
            />
              </label>

              {!confirmationAction ? (
                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-stone-200 pt-4">
                  <button
                    className="min-h-11 rounded-md border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-800 disabled:opacity-50"
                    disabled={busy}
                    type="button"
                    onClick={() => onSaveDraft(workingClosure)}
                  >
                    {busy ? "Guardando…" : "Guardar borrador"}
                  </button>
                  {savedClosure ? (
                    <button
                      className="min-h-11 px-3 text-sm font-semibold text-stone-600 underline decoration-stone-300 underline-offset-4 transition-colors hover:text-stone-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-50"
                      disabled={busy}
                      type="button"
                      onClick={() =>
                        setWorkingClosure({
                          ...generatedDraft,
                          id: savedClosure.id,
                          version: savedClosure.version,
                          note: workingClosure.note,
                        })
                      }
                    >
                      Regenerar con datos actuales
                    </button>
                  ) : null}
                  <button
                    className="min-h-11 rounded-md bg-stone-950 px-4 text-sm font-semibold text-white transition-colors hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-950 disabled:opacity-50"
                    disabled={busy || !canClose}
                    type="button"
                    onClick={() => setConfirmationAction("close")}
                  >
                    Cerrar mes
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : workingClosure.note ? (
        <div className="mt-5 border-l-2 border-emerald-700 pl-4">
          <p className="text-xs font-semibold text-stone-500">Nota del mes</p>
          <p className="mt-1 text-sm leading-6 text-stone-800">
            {workingClosure.note}
          </p>
        </div>
      ) : null}

      <details className="mt-4 border-t border-stone-200 pt-4">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700">
          Ver comparacion y detalle
        </summary>
        {comparison && previousClosure ? (
          <section className="mt-4">
            <h3 className="text-base font-semibold text-stone-950">
              Comparacion con {formatMonth(previousClosure.monthKey)}
            </h3>
            <div className="mt-3 grid gap-x-6 gap-y-2 md:grid-cols-2 xl:grid-cols-5">
              <ComparisonRow label="Patrimonio" value={comparison.netWorth} />
              <ComparisonRow
                label="Capital invertido"
                value={comparison.investedCapital}
              />
              <ComparisonRow
                label="Gasto mensual"
                value={comparison.monthlyExpenses}
                inverse
              />
              <ComparisonRow
                label="Resultado"
                value={comparison.monthlyResult}
              />
              <ComparisonRow
                label="Deuda total"
                value={comparison.debtBalance}
                inverse
              />
            </div>
          </section>
        ) : null}
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <SnapshotCount
            label="Patrimonio"
            count={workingClosure.wealthSnapshot.length}
            empty="Sin activos cargados"
          />
          <SnapshotCount
            label="Inversiones"
            count={workingClosure.portfolioSnapshot.length}
            empty="Sin posiciones cargadas"
          />
          <SnapshotCount
            label="Negocios"
            count={workingClosure.businessesSnapshot.length}
            empty="Sin negocios cargados"
          />
        </div>
      </details>
        </>
      ) : (
        <div className="mt-5 rounded-md border border-stone-200 bg-stone-50 px-4 py-5 sm:px-5">
          <p className="text-sm font-semibold text-stone-900">
            Sin datos confirmados para este mes
          </p>
          <p className="mt-1 text-sm leading-6 text-stone-600">
            No hay movimientos ni un cierre guardado.
          </p>
          <button
            className="mt-4 min-h-11 rounded-md border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            type="button"
            onClick={() => setManualEntryOpen(true)}
          >
            Crear cierre manual
          </button>
        </div>
      )}

      {error ? (
        <p
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm leading-6 text-red-900"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      {exportError ? (
        <p
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm leading-6 text-red-900"
          role="alert"
        >
          {exportError}
        </p>
      ) : null}

      {showClosureContent && !canClose && !isClosed ? (
        <p className="mt-4 text-sm leading-6 text-stone-600">
          El mes en curso queda como vista previa. Podrás confirmarlo cuando
          termine.
        </p>
      ) : null}

      {showClosureContent && confirmationAction ? (
        <div className="mt-5 flex flex-col gap-3 rounded-md border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-2xl text-sm leading-6 text-amber-950">
            {confirmationAction === "close"
              ? "Se guardará una foto histórica. No se crearán transacciones ni se cambiarán los datos actuales."
              : confirmationAction === "refresh"
                ? "Se actualizarán los movimientos del mes y se archivará la versión anterior."
              : "La versión confirmada quedará archivada y el mes volverá a borrador para corregirse."}
          </p>
          <div className="flex shrink-0 gap-2">
            <button
              className="min-h-10 rounded-md border border-amber-300 bg-white px-3 text-sm font-semibold text-stone-800 transition-colors hover:bg-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 disabled:opacity-50"
              disabled={busy}
              type="button"
              onClick={() => setConfirmationAction(null)}
            >
              Cancelar
            </button>
            <button
              className="min-h-10 rounded-md bg-stone-950 px-3 text-sm font-semibold text-white transition-colors hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-950 disabled:opacity-50"
              disabled={busy}
              type="button"
              onClick={confirmAction}
            >
              {busy ? "Guardando…" : "Confirmar"}
            </button>
          </div>
        </div>
      ) : null}

      {showClosureContent && !confirmationAction && isClosed ? (
        <div className="mt-5 border-t border-stone-200 pt-5">
          <button
            className="min-h-11 rounded-md border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-800 disabled:opacity-50"
            disabled={busy}
            type="button"
            onClick={() => setConfirmationAction("reopen")}
          >
            Reabrir cierre
          </button>
        </div>
      ) : null}
    </section>
  );
}

function ComparisonRow({
  label,
  value,
  inverse = false,
}: {
  label: string;
  value: number;
  inverse?: boolean;
}) {
  const favorable = inverse ? value <= 0 : value >= 0;

  return (
    <div className="flex items-center justify-between gap-3 py-2 text-sm md:block">
      <p className="text-stone-500">{label}</p>
      <p
        className={`libertad-number font-semibold ${
          value === 0
            ? "text-stone-700"
            : favorable
              ? "text-emerald-800"
              : "text-amber-800"
        }`}
      >
        {value > 0 ? "+" : ""}
        {currencyFormatter.format(value)}
      </p>
    </div>
  );
}

function SnapshotCount({
  label,
  count,
  empty,
}: {
  label: string;
  count: number;
  empty: string;
}) {
  return (
    <div className="rounded-md bg-stone-50 px-3 py-3">
      <p className="text-sm font-semibold text-stone-800">{label}</p>
      <p className="mt-1 text-xs leading-5 text-stone-500">
        {count > 0 ? `${count} registro(s) preservado(s)` : empty}
      </p>
    </div>
  );
}

function formatMonth(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Intl.DateTimeFormat("es-UY", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, 1));
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es-UY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function roundToTwo(value: number) {
  return Math.round(value * 100) / 100;
}

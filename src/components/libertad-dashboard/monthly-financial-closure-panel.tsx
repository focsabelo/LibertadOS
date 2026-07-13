"use client";

import { useMemo, useState } from "react";
import {
  currencyFormatter,
  percentFormatter,
} from "@/components/libertad-dashboard/formatting";
import { MetricCard } from "@/components/libertad-dashboard/shared-components";
import {
  compareMonthlyFinancialClosures,
  isMonthClosable,
  type MonthlyFinancialClosure,
  type MonthlyFinancialClosureSummary,
} from "@/lib/monthly-financial-closures";

type Props = {
  selectedMonthKey: string;
  generatedDraft: MonthlyFinancialClosure;
  savedClosure?: MonthlyFinancialClosure;
  previousClosure?: MonthlyFinancialClosure;
  busy: boolean;
  error: string;
  onMonthChange: (monthKey: string) => void;
  onSaveDraft: (closure: MonthlyFinancialClosure) => Promise<void>;
  onClose: (closure: MonthlyFinancialClosure) => Promise<void>;
  onReopen: (monthKey: string) => Promise<void>;
};

type ConfirmationAction = "close" | "reopen" | null;

const editableFields: {
  key: keyof Pick<
    MonthlyFinancialClosureSummary,
    "baseMonthlyIncome" | "netWorth" | "investedCapital" | "debtBalance"
  >;
  label: string;
  detail: string;
}[] = [
  {
    key: "baseMonthlyIncome",
    label: "Ingreso base del mes",
    detail: "Ajustalo si el sueldo de ese mes fue distinto al actual.",
  },
  {
    key: "netWorth",
    label: "Patrimonio al cierre",
    detail: "Foto histórica; no cambia tus datos actuales.",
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
  savedClosure,
  previousClosure,
  busy,
  error,
  onMonthChange,
  onSaveDraft,
  onClose,
  onReopen,
}: Props) {
  const sourceClosure = savedClosure ?? generatedDraft;
  const [workingClosure, setWorkingClosure] =
    useState<MonthlyFinancialClosure>(sourceClosure);
  const [confirmationAction, setConfirmationAction] =
    useState<ConfirmationAction>(null);

  const isClosed = savedClosure?.status === "closed";
  const canClose = isMonthClosable(selectedMonthKey);
  const comparison = useMemo(
    () => compareMonthlyFinancialClosures(workingClosure, previousClosure),
    [previousClosure, workingClosure],
  );

  function updateSummary(
    key: (typeof editableFields)[number]["key"],
    rawValue: string,
  ) {
    const value = Math.max(0, Number(rawValue) || 0);

    setWorkingClosure((current) => {
      const summary = { ...current.summary, [key]: value };

      if (key === "baseMonthlyIncome") {
        summary.monthlyIncome = roundToTwo(value + summary.extraIncome);
        summary.monthlyResult = roundToTwo(
          summary.monthlyIncome - summary.monthlyExpenses - summary.debtAdded,
        );
        summary.savingRate =
          summary.monthlyIncome > 0
            ? roundToTwo(
                (summary.monthlyResult / summary.monthlyIncome) * 100,
              )
            : 0;
      }

      if (key === "netWorth") {
        summary.freedomProgressPercent =
          summary.freedomNumber > 0
            ? roundToTwo((value / summary.freedomNumber) * 100)
            : 0;
      }

      return { ...current, summary };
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

      setConfirmationAction(null);
    } catch {
      // The parent keeps the actionable persistence error visible inline.
    }
  }

  return (
    <section className="libertad-surface rounded-lg p-5 sm:p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-emerald-800">
            Registro mensual
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-950 text-balance">
            Una foto confirmada que no cambia con el mes siguiente
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
            Guarda patrimonio, inversiones, negocios y flujos en un único
            cierre. El borrador no afecta el dashboard ni crea transacciones.
          </p>
        </div>

        <label className="grid min-w-48 gap-2 text-sm font-medium text-stone-700">
          Mes a revisar
          <input
            className="min-h-11 rounded-md border border-stone-300 bg-white px-3 text-stone-950 outline-none transition-colors focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
            max={currentMonthKey()}
            type="month"
            value={selectedMonthKey}
            onChange={(event) => onMonthChange(event.target.value)}
          />
        </label>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2 border-y border-stone-200 py-3 text-sm">
        <span
          className={`inline-flex min-h-8 items-center rounded-md border px-2.5 font-semibold ${
            isClosed
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          {isClosed
            ? `Cerrado · versión ${workingClosure.version}`
            : savedClosure
              ? `Borrador · versión ${workingClosure.version}`
              : "Borrador generado"}
        </span>
        <span className="text-stone-500">
          {formatMonth(selectedMonthKey)}
          {workingClosure.closedAt
            ? ` · confirmado ${formatDate(workingClosure.closedAt)}`
            : " · todavía no forma parte del historial"}
        </span>
      </div>

      <div className="libertad-card-grid mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Patrimonio"
          value={currencyFormatter.format(workingClosure.summary.netWorth)}
          detail={`${percentFormatter.format(workingClosure.summary.freedomProgressPercent)}% del número de libertad`}
          tone="blue"
        />
        <MetricCard
          label="Capital invertido"
          value={currencyFormatter.format(
            workingClosure.summary.investedCapital,
          )}
          detail={currencyFormatter.format(
            workingClosure.summary.investmentAmount,
          ) + " invertidos durante el mes"}
          tone="green"
        />
        <MetricCard
          label="Resultado mensual"
          value={currencyFormatter.format(
            workingClosure.summary.monthlyResult,
          )}
          detail={`${percentFormatter.format(workingClosure.summary.savingRate)}% de ahorro`}
          tone={workingClosure.summary.monthlyResult >= 0 ? "green" : "red"}
        />
        <MetricCard
          label="Deuda total"
          value={currencyFormatter.format(
            workingClosure.summary.debtBalance,
          )}
          detail={`${currencyFormatter.format(workingClosure.summary.debtAdded)} de presión nueva`}
          tone={workingClosure.summary.debtBalance > 0 ? "amber" : "neutral"}
        />
      </div>

      {!isClosed ? (
        <section className="mt-5 rounded-md bg-stone-50 p-4 sm:p-5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <h3 className="text-lg font-semibold text-stone-950">
              Revisar la foto antes de cerrar
            </h3>
            <p className="text-xs leading-5 text-stone-500">
              Los ajustes solo pertenecen a este cierre.
            </p>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {editableFields.map((field) => (
              <label key={field.key} className="grid gap-2">
                <span className="text-sm font-medium text-stone-800">
                  {field.label}
                </span>
                <input
                  className="min-h-11 rounded-md border border-stone-300 bg-white px-3 text-sm text-stone-950 outline-none transition-colors focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  type="number"
                  value={workingClosure.summary[field.key]}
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
                  ...current,
                  note: event.target.value,
                }))
              }
            />
          </label>
        </section>
      ) : workingClosure.note ? (
        <div className="mt-5 border-l-2 border-emerald-700 pl-4">
          <p className="text-xs font-semibold text-stone-500">Nota del mes</p>
          <p className="mt-1 text-sm leading-6 text-stone-800">
            {workingClosure.note}
          </p>
        </div>
      ) : null}

      {comparison && previousClosure ? (
        <section className="mt-5 border-t border-stone-200 pt-5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <h3 className="text-lg font-semibold text-stone-950">
              Comparacion con {formatMonth(previousClosure.monthKey)}
            </h3>
            <p className="text-xs leading-5 text-stone-500">
              Solo usa cierres confirmados.
            </p>
          </div>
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

      <details className="mt-5 border-t border-stone-200 pt-4">
        <summary className="cursor-pointer text-sm font-semibold text-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700">
          Ver detalle congelado
        </summary>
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

      {error ? (
        <p
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm leading-6 text-red-900"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      {!canClose && !isClosed ? (
        <p className="mt-4 text-sm leading-6 text-stone-600">
          El mes en curso queda como vista previa. Podrás confirmarlo cuando
          termine.
        </p>
      ) : null}

      {confirmationAction ? (
        <div className="mt-5 flex flex-col gap-3 rounded-md border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-2xl text-sm leading-6 text-amber-950">
            {confirmationAction === "close"
              ? "Se guardará una foto histórica. No se crearán transacciones ni se cambiarán los datos actuales."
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
      ) : (
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-stone-200 pt-5">
          {isClosed ? (
            <button
              className="min-h-11 rounded-md border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-800 disabled:opacity-50"
              disabled={busy}
              type="button"
              onClick={() => setConfirmationAction("reopen")}
            >
              Reabrir cierre
            </button>
          ) : (
            <>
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
            </>
          )}
        </div>
      )}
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

function currentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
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

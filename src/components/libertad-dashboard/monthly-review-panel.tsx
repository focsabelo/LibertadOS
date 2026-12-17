"use client";

import { useState } from "react";
import { currencyFormatter, formatCurrencyAmount } from "@/components/libertad-dashboard/formatting";
import { MetricCard } from "@/components/libertad-dashboard/shared-components";
import { MonthlyReviewWaterfall } from "@/components/libertad-dashboard/monthly-review-waterfall";
import {
  MonthlyReviewComparison,
  MonthlyReviewTrend,
} from "@/components/libertad-dashboard/monthly-review-trend";
import {
  buildMonthlyReviewTrendModel,
  monthlyReviewMonthLabel,
} from "@/components/libertad-dashboard/monthly-review-trend-model";
import type {
  MonthlyReviewAnalysis,
  MonthlyReviewStatus,
  MonthlyReviewTransaction,
} from "@/lib/finance";

type Props = {
  analysis: MonthlyReviewAnalysis;
  transactions: MonthlyReviewTransaction[];
};

export function MonthlyReviewPanel({
  analysis,
  transactions,
}: Props) {
  const status = monthlyReviewStatusCopy(analysis.status);
  const trendModel = buildMonthlyReviewTrendModel({
    transactions,
    currentMonthKey: analysis.monthKey,
    currentReview: analysis.hasConfirmedData ? analysis : undefined,
  });
  const [historyOpen, setHistoryOpen] = useState(false);
  const historyId = `monthly-review-history-${analysis.monthKey}`;

  return (
    <section className="grid gap-5">
      <div className="libertad-surface rounded-lg p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <h2 className="text-xl font-semibold text-stone-950">
              Revision mensual
            </h2>
            <span className="text-sm font-medium text-emerald-800">
              {monthlyReviewMonthLabel(analysis.monthKey)}
            </span>
          </div>
          <span
            className={`inline-flex min-h-9 items-center rounded-md border px-3 text-sm font-semibold ${status.classes}`}
          >
            Mes {status.label}
          </span>
        </div>

        <div className="mt-4 grid gap-2 md:grid-cols-3">
          <MetricCard
            label="Resultado del mes"
            value={formatCurrencyAmount("USD", analysis.savingsAmount, 2)}
            tone={analysis.savingsAmount >= 0 ? "green" : "red"}
          />
          <MetricCard
            label="Ingresos del mes"
            value={currencyFormatter.format(analysis.monthlyIncome)}
            tone={analysis.monthlyIncome > 0 ? "green" : "neutral"}
          />
          <MetricCard
            label="Gastos del mes"
            value={formatCurrencyAmount("USD", analysis.monthlyExpenses, 2)}
            detail={analysis.fixedExpensesOutsideNotes > 0
              ? `Incluye ${formatCurrencyAmount("USD", analysis.fixedExpensesOutsideNotes, 2)} de fijos sin pago en Notas.`
              : undefined}
            tone={analysis.monthlyExpenses > 0 ? "amber" : "neutral"}
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 border-y border-stone-200 py-3">
          <ReviewFact
            label="Inversion realizada"
            value={currencyFormatter.format(analysis.investmentAmount)}
          />
          <ReviewFact
            label="Deuda agregada"
            value={currencyFormatter.format(analysis.debtAdded)}
          />
          <ReviewFact
            label="Compras grandes"
            value={analysis.bigPurchaseCount.toString()}
          />
          <ReviewFact
            label="Compras con impulso"
            value={analysis.emotionalPurchaseCount.toString()}
          />
        </div>

        {analysis.hasConfirmedData ? (
          <MonthlyReviewWaterfall analysis={analysis} />
        ) : null}

        {analysis.hasConfirmedData ? (
          <div className="mt-4 border-t border-stone-200 pt-4">
            <button
              aria-controls={historyId}
              aria-expanded={historyOpen}
              className="min-h-11 w-full rounded-md px-2 text-left text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              type="button"
              onClick={() => setHistoryOpen((open) => !open)}
            >
              {historyOpen
                ? "Ocultar evolucion y comparacion"
                : "Ver evolucion y comparacion"}
            </button>
            {historyOpen ? (
              <div className="mt-3 grid gap-5" id={historyId}>
                <MonthlyReviewTrend
                  currentMonthKey={analysis.monthKey}
                  model={trendModel}
                />
                <MonthlyReviewComparison
                  comparison={trendModel.comparison}
                  previousMonthKey={trendModel.previousMonthKey}
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {!analysis.hasConfirmedData ? (
          <div className="mt-5 rounded-md border border-dashed border-stone-300 bg-stone-50 p-4 text-sm leading-6 text-stone-700">
            No hay sueldo confirmado ni movimientos reales para este mes. Carga
            el sueldo en Configuracion y usa Notas para gastos e ingresos extra.
          </div>
        ) : null}
      </div>
    </section>
  );
}

function ReviewFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-36 items-baseline justify-between gap-2 sm:block">
      <p className="text-xs font-medium text-stone-500">{label}</p>
      <p className="libertad-number text-sm font-semibold text-stone-900 sm:mt-0.5">
        {value}
      </p>
    </div>
  );
}

function monthlyReviewStatusCopy(status: MonthlyReviewStatus) {
  const copy = {
    fuerte: {
      label: "fuerte",
      classes: "border-emerald-200 bg-emerald-50 text-emerald-950",
    },
    correcto: {
      label: "correcto",
      classes: "border-sky-200 bg-sky-50 text-sky-950",
    },
    debil: {
      label: "debil",
      classes: "border-amber-200 bg-amber-50 text-amber-950",
    },
    alerta: {
      label: "de alerta",
      classes: "border-red-200 bg-red-50 text-red-950",
    },
  } as const;

  return copy[status];
}

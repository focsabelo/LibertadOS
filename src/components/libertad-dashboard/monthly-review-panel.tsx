"use client";

import {
  currencyFormatter,
  percentFormatter,
} from "@/components/libertad-dashboard/formatting";
import {
  FireRow,
  MetricCard,
} from "@/components/libertad-dashboard/shared-components";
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
  confirmedMonthlyIncome: number;
};

export function MonthlyReviewPanel({
  analysis,
  transactions,
  confirmedMonthlyIncome,
}: Props) {
  const status = monthlyReviewStatusCopy(analysis.status);
  const trendModel = buildMonthlyReviewTrendModel({
    transactions,
    currentMonthKey: analysis.monthKey,
    confirmedMonthlyIncome,
  });

  return (
    <section className="grid gap-5">
      <div className="libertad-surface rounded-lg p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-stone-950">
              Revision mensual
            </h2>
            <p className="mt-1 text-sm font-medium text-emerald-800">
              Mes actual — {monthlyReviewMonthLabel(analysis.monthKey)}
            </p>
          </div>
          <span
            className={`inline-flex min-h-9 items-center rounded-md border px-3 text-sm font-semibold ${status.classes}`}
          >
            Mes {status.label}
          </span>
        </div>

        <div className="libertad-card-grid mt-5 grid gap-3">
          <MetricCard
            label="Ingresos del mes"
            value={currencyFormatter.format(analysis.monthlyIncome)}
            detail={analysis.monthKey}
            tone={analysis.monthlyIncome > 0 ? "green" : "neutral"}
          />
          <MetricCard
            label="Gastos del mes"
            value={currencyFormatter.format(analysis.monthlyExpenses)}
            tone={analysis.monthlyExpenses > 0 ? "amber" : "neutral"}
          />
          <MetricCard
            label="Tasa de ahorro"
            value={`${percentFormatter.format(analysis.savingRate)}%`}
            tone={analysis.savingRate >= 20 ? "green" : "amber"}
          />
          <MetricCard
            label="Inversion realizada"
            value={currencyFormatter.format(analysis.investmentAmount)}
            tone={analysis.investmentAmount > 0 ? "green" : "neutral"}
          />
        </div>

        {analysis.hasConfirmedData ? (
          <MonthlyReviewWaterfall analysis={analysis} />
        ) : null}

        {analysis.hasConfirmedData ? (
          <MonthlyReviewTrend
            currentMonthKey={analysis.monthKey}
            model={trendModel}
          />
        ) : null}

        {!analysis.hasConfirmedData ? (
          <div className="mt-5 rounded-md border border-dashed border-stone-300 bg-stone-50 p-4 text-sm leading-6 text-stone-700">
            No hay sueldo confirmado ni movimientos reales para este mes. Carga
            el sueldo en Configuracion y usa Notas para gastos e ingresos extra.
          </div>
        ) : null}
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="libertad-surface rounded-lg p-5 sm:p-6">
          <h3 className="text-xl font-semibold text-stone-950">
            Cierre operativo
          </h3>
          <div className="mt-4 grid gap-2">
            <FireRow
              label="Resultado del mes"
              value={currencyFormatter.format(analysis.savingsAmount)}
              detail="Ganancia o perdida: ingresos menos gastos y presion mensual de deuda."
            />
            <FireRow
              label="Deuda agregada"
              value={currencyFormatter.format(analysis.debtAdded)}
              detail="Presion mensual confirmada de deuda nueva del mes."
            />
            <FireRow
              label="Compras grandes"
              value={analysis.bigPurchaseCount.toString()}
              detail="Gastos reales por encima del umbral de compra grande."
            />
            <FireRow
              label="Compras con impulso"
              value={analysis.emotionalPurchaseCount.toString()}
              detail="Senales anti-error confirmadas en gastos reales."
            />
          </div>
        </section>
        <MonthlyReviewComparison
          comparison={trendModel.comparison}
          previousMonthKey={trendModel.previousMonthKey}
        />
      </div>

    </section>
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

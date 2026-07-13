"use client";

import { currencyFormatter, percentFormatter } from "./formatting";
import {
  monthlyReviewMonthLabel,
  type MonthlyReviewTrendComparison,
  type MonthlyReviewTrendModel,
  type MonthlyReviewTrendPoint,
} from "./monthly-review-trend-model";

export function MonthlyReviewTrend({
  model,
  currentMonthKey,
}: {
  model: MonthlyReviewTrendModel;
  currentMonthKey: string;
}) {
  if (!model.hasData) {
    return (
      <section className="mt-5 rounded-md border border-dashed border-stone-300 bg-stone-50 p-4">
        <p className="text-sm font-semibold text-stone-900">Evolucion mensual</p>
        <p className="mt-1 text-sm leading-6 text-stone-600">
          El historial aparecera cuando existan ingresos, gastos o deuda
          confirmados con fecha.
        </p>
      </section>
    );
  }

  const largestFlow = Math.max(
    1,
    ...model.points.flatMap((point) => [point.income, point.outflows]),
  );

  return (
    <figure className="mt-5 rounded-md border border-stone-200 bg-stone-50 p-4 sm:p-5">
      <figcaption>
        <p className="text-sm font-semibold text-stone-950">Evolucion mensual</p>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-stone-600">
          Mira cuanto entro, cuanto salio y con que saldo termino cada mes. El
          sueldo base se incorpora solo al mes actual.
        </p>
      </figcaption>

      <ol className="mt-4 divide-y divide-stone-200 border-y border-stone-200">
        {model.points.map((point) => (
          <MonthlyFlowRow
            key={point.monthKey}
            current={point.monthKey === currentMonthKey}
            largestFlow={largestFlow}
            point={point}
          />
        ))}
      </ol>
    </figure>
  );
}

export function MonthlyReviewComparison({
  comparison,
  previousMonthKey,
}: {
  comparison?: MonthlyReviewTrendComparison;
  previousMonthKey: string;
}) {
  return (
    <section className="libertad-surface rounded-lg p-5 sm:p-6">
      <p className="text-sm font-semibold text-emerald-800">
        Contra el mes anterior
      </p>
      <h3 className="mt-1 text-xl font-semibold text-stone-950">
        {monthlyReviewMonthLabel(previousMonthKey)}
      </h3>
      <p className="mt-2 text-sm leading-6 text-stone-600">
        Variacion de movimientos confirmados con fecha. No incluye el sueldo
        base configurado como si fuera historico.
      </p>

      {comparison ? (
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <ComparisonMetric
            label="Ingresos"
            tone={changeTone(comparison.incomeChange, true)}
            value={signedCurrency(comparison.incomeChange)}
          />
          <ComparisonMetric
            label="Gastos"
            tone={changeTone(comparison.outflowsChange, false)}
            value={signedCurrency(comparison.outflowsChange)}
          />
          <ComparisonMetric
            label="Resultado"
            tone={changeTone(comparison.resultChange, true)}
            value={signedCurrency(comparison.resultChange)}
          />
          <ComparisonMetric
            label="Tasa de ahorro"
            tone={changeTone(comparison.savingRateChange, true)}
            value={signedPercent(comparison.savingRateChange)}
          />
        </dl>
      ) : (
        <p className="mt-4 text-sm leading-6 text-stone-600">
          Falta un mes comparable.
        </p>
      )}
    </section>
  );
}

function ComparisonMetric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "good" | "bad" | "neutral";
}) {
  const toneClasses = {
    good: "border-emerald-600 text-emerald-900",
    bad: "border-red-500 text-red-900",
    neutral: "border-stone-300 text-stone-800",
  } as const;

  return (
    <div className={`border-l-2 pl-3 ${toneClasses[tone]}`}>
      <dt className="text-xs font-medium text-stone-600">{label}</dt>
      <dd className="libertad-number mt-1 text-base font-semibold">{value}</dd>
    </div>
  );
}

function changeTone(value: number, positiveIsGood: boolean) {
  if (value === 0) {
    return "neutral" as const;
  }

  return (value > 0) === positiveIsGood ? ("good" as const) : ("bad" as const);
}

function signedCurrency(value: number) {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";

  return `${sign}${currencyFormatter.format(Math.abs(value))}`;
}

function signedPercent(value: number) {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";

  return `${sign}${percentFormatter.format(Math.abs(value))} pp`;
}

function MonthlyFlowRow({
  point,
  largestFlow,
  current,
}: {
  point: MonthlyReviewTrendPoint;
  largestFlow: number;
  current: boolean;
}) {
  const positive = point.result > 0;
  const negative = point.result < 0;
  const resultLabel = positive ? "Sobró" : negative ? "Faltó" : "Saldo";
  const resultValue = negative ? Math.abs(point.result) : point.result;

  return (
    <li className="grid gap-4 py-4 md:grid-cols-[7rem_minmax(0,1fr)_10rem] md:items-center md:gap-6">
      <div>
        <p className="libertad-number text-base font-semibold text-stone-950">
          {point.label}
        </p>
        {current ? (
          <span className="mt-1 inline-flex rounded-sm border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[0.68rem] font-semibold text-emerald-900">
            Mes actual
          </span>
        ) : null}
      </div>

      <div className="grid gap-3">
        <FlowBar
          label="Entró"
          tone="bg-emerald-700"
          value={point.income}
          widthPercent={(point.income / largestFlow) * 100}
        />
        <FlowBar
          label="Salió"
          tone="bg-amber-600"
          value={point.outflows}
          widthPercent={(point.outflows / largestFlow) * 100}
        />
      </div>

      <div
        className={`rounded-md px-3 py-2 md:text-right ${
          positive
            ? "bg-emerald-50 text-emerald-950"
            : negative
              ? "bg-red-50 text-red-950"
              : "bg-white text-stone-800"
        }`}
      >
        <p className="text-xs font-medium opacity-70">{resultLabel}</p>
        <p className="libertad-number mt-0.5 text-base font-semibold">
          {currencyFormatter.format(resultValue)}
        </p>
      </div>
    </li>
  );
}

function FlowBar({
  label,
  value,
  widthPercent,
  tone,
}: {
  label: string;
  value: number;
  widthPercent: number;
  tone: string;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium text-stone-600">{label}</span>
        <span className="libertad-number font-semibold text-stone-950">
          {currencyFormatter.format(value)}
        </span>
      </div>
      <div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-sm bg-stone-200">
        <div
          className={`h-full rounded-sm ${tone}`}
          style={{ width: `${Math.min(100, Math.max(0, widthPercent))}%` }}
        />
      </div>
    </div>
  );
}

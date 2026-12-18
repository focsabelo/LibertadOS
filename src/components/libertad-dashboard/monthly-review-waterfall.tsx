"use client";

import type { MonthlyReviewAnalysis } from "@/lib/finance";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { currencyFormatter } from "./formatting";
import { buildMonthlyReviewWaterfallModel } from "./monthly-review-waterfall-model";

const pointStyles = {
  income: { fill: "var(--positive)", dot: "bg-[var(--positive)]" },
  expense: { fill: "var(--warning)", dot: "bg-[var(--warning)]" },
  debt: { fill: "var(--negative)", dot: "bg-[var(--negative)]" },
  result_positive: { fill: "var(--info)", dot: "bg-[var(--info)]" },
  result_negative: { fill: "var(--negative)", dot: "bg-[var(--negative)]" },
} as const;

const compactCurrencyFormatter = new Intl.NumberFormat("es-UY", {
  currency: "USD",
  maximumFractionDigits: 1,
  notation: "compact",
  style: "currency",
});

export function MonthlyReviewWaterfall({
  analysis,
}: {
  analysis: MonthlyReviewAnalysis;
}) {
  const model = buildMonthlyReviewWaterfallModel(analysis);

  if (!model.hasData) {
    return (
      <div className="mt-5 rounded-md border border-dashed border-stone-300 bg-stone-50 p-4 text-sm leading-6 text-stone-700">
        El puente aparece cuando el mes tiene ingresos, gastos o deuda para
        comparar.
      </div>
    );
  }

  return (
    <figure className="mt-5 rounded-md border border-stone-200 bg-stone-50 p-4 sm:p-5">
      <figcaption>
        <p className="text-sm font-semibold text-stone-950">
          Puente del resultado mensual
        </p>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-stone-600">
          Parte del ingreso y muestra como gastos y deuda forman el resultado
          que impacta en tu patrimonio.
        </p>
      </figcaption>

      <div className="mt-4 min-w-0">
        <BarChart
          accessibilityLayer
          data={model.points}
          desc="Puente desde el ingreso mensual, descontando gastos y deuda hasta llegar al resultado del mes."
          margin={{ bottom: 4, left: 0, right: 8, top: 8 }}
          responsive
          role="img"
          style={{ height: 270, width: "100%" }}
          title="Puente del resultado mensual"
        >
          <CartesianGrid stroke="var(--grid)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            axisLine={false}
            dataKey="label"
            tick={{ fill: "var(--muted)", fontSize: 12 }}
            tickLine={false}
          />
          <YAxis
            axisLine={false}
            tick={{ fill: "var(--muted)", fontSize: 11 }}
            tickFormatter={formatCompactCurrency}
            tickLine={false}
            width={68}
          />
          <Tooltip
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--line)",
              borderRadius: "0.375rem",
              boxShadow: "0 8px 24px rgb(27 23 15 / 0.08)",
              color: "var(--foreground)",
              fontSize: "0.75rem",
            }}
            cursor={{ fill: "var(--surface-quiet)" }}
            formatter={(_value, _name, item) => [
              formatSignedCurrency(Number(item.payload.amount)),
              "Movimiento",
            ]}
          />
          <ReferenceLine stroke="var(--muted)" y={0} />
          <Bar dataKey="range" maxBarSize={58} name="Movimiento" radius={4}>
            {model.points.map((point) => (
              <Cell fill={pointStyles[point.kind].fill} key={point.key} />
            ))}
          </Bar>
        </BarChart>
      </div>

      <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {model.points.map((point) => (
          <li
            className="flex items-center justify-between gap-3 rounded-md border border-stone-200 bg-white px-3 py-2"
            key={point.key}
          >
            <span className="inline-flex min-w-0 items-center gap-2 text-sm font-medium text-stone-700">
              <span
                aria-hidden="true"
                className={`size-2.5 shrink-0 rounded-sm ${pointStyles[point.kind].dot}`}
              />
              {point.label}
            </span>
            <span className="libertad-number shrink-0 text-sm font-semibold text-stone-950">
              {formatSignedCurrency(point.amount)}
            </span>
          </li>
        ))}
      </ul>

      {model.investmentAmount > 0 ? (
        <p className="mt-3 rounded-md border border-sky-100 bg-sky-50 px-3 py-2 text-xs leading-5 text-sky-950">
          Inversion realizada: {currencyFormatter.format(model.investmentAmount)}.
          Se muestra como dato separado y no se descuenta otra vez del resultado.
        </p>
      ) : null}
    </figure>
  );
}

function formatCompactCurrency(value: number) {
  return compactCurrencyFormatter.format(value);
}

function formatSignedCurrency(value: number) {
  const formatted = currencyFormatter.format(Math.abs(value));

  if (value > 0) {
    return `+${formatted}`;
  }

  if (value < 0) {
    return `-${formatted}`;
  }

  return currencyFormatter.format(0);
}

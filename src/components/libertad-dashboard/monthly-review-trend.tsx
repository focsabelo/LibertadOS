"use client";

import type { MonthlyReviewTransaction } from "@/lib/finance";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { currencyFormatter } from "./formatting";
import { buildMonthlyReviewTrendModel } from "./monthly-review-trend-model";

const compactCurrencyFormatter = new Intl.NumberFormat("es-UY", {
  currency: "USD",
  maximumFractionDigits: 1,
  notation: "compact",
  style: "currency",
});

export function MonthlyReviewTrend({
  transactions,
  currentMonthKey,
  confirmedMonthlyIncome,
}: {
  transactions: MonthlyReviewTransaction[];
  currentMonthKey: string;
  confirmedMonthlyIncome: number;
}) {
  const model = buildMonthlyReviewTrendModel({
    transactions,
    currentMonthKey,
    confirmedMonthlyIncome,
  });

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

  const latest = model.points.at(-1);

  return (
    <figure className="mt-5 rounded-md border border-stone-200 bg-stone-50 p-4 sm:p-5">
      <figcaption>
        <p className="text-sm font-semibold text-stone-950">Evolucion mensual</p>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-stone-600">
          Compara meses con datos confirmados. El sueldo base se incorpora solo
          al mes actual.
        </p>
      </figcaption>

      <LineChart
        accessibilityLayer
        data={model.points}
        desc="Evolucion mensual de ingresos, egresos y resultado a partir de movimientos financieros confirmados."
        margin={{ bottom: 4, left: 0, right: 12, top: 16 }}
        responsive
        role="img"
        style={{ height: 280, width: "100%" }}
        title="Evolucion mensual de ingresos, egresos y resultado"
      >
        <CartesianGrid stroke="#e7e5e4" strokeDasharray="3 3" vertical={false} />
        <XAxis
          axisLine={false}
          dataKey="label"
          tick={{ fill: "#78716c", fontSize: 11 }}
          tickLine={false}
        />
        <YAxis
          axisLine={false}
          tick={{ fill: "#78716c", fontSize: 11 }}
          tickFormatter={(value) => compactCurrencyFormatter.format(Number(value))}
          tickLine={false}
          width={68}
        />
        <Tooltip
          contentStyle={{
            background: "#ffffff",
            border: "1px solid #d6d3d1",
            borderRadius: "0.375rem",
            boxShadow: "0 8px 24px rgb(27 23 15 / 0.08)",
            color: "#1c1917",
            fontSize: "0.75rem",
          }}
          formatter={(value, name) => [
            currencyFormatter.format(Number(value)),
            String(name),
          ]}
        />
        <ReferenceLine stroke="#a8a29e" y={0} />
        <Line
          dataKey="income"
          dot={{ fill: "#047857", r: 3, strokeWidth: 0 }}
          isAnimationActive={false}
          name="Ingresos"
          stroke="#047857"
          strokeWidth={2}
          type="monotone"
        />
        <Line
          dataKey="outflows"
          dot={{ fill: "#d97706", r: 3, strokeWidth: 0 }}
          isAnimationActive={false}
          name="Egresos"
          stroke="#d97706"
          strokeWidth={2}
          type="monotone"
        />
        <Line
          dataKey="result"
          dot={{ fill: "#0369a1", r: 3, strokeWidth: 0 }}
          isAnimationActive={false}
          name="Resultado"
          stroke="#0369a1"
          strokeWidth={2}
          type="monotone"
        />
      </LineChart>

      <ul className="mt-3 grid gap-2 sm:grid-cols-3">
        <TrendLegend label="Ingresos" tone="bg-emerald-700" value={latest?.income ?? 0} />
        <TrendLegend label="Egresos" tone="bg-amber-600" value={latest?.outflows ?? 0} />
        <TrendLegend
          label="Resultado"
          tone="bg-sky-700"
          value={latest?.result ?? 0}
          signed
        />
      </ul>
    </figure>
  );
}

function TrendLegend({
  label,
  tone,
  value,
  signed = false,
}: {
  label: string;
  tone: string;
  value: number;
  signed?: boolean;
}) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-md bg-white px-3 py-2">
      <span className="flex min-w-0 items-center gap-2 text-sm text-stone-700">
        <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-sm ${tone}`} />
        <span className="truncate">{label}</span>
      </span>
      <span className="libertad-number shrink-0 text-sm font-semibold text-stone-950">
        {signed && value > 0 ? "+" : ""}
        {currencyFormatter.format(value)}
      </span>
    </li>
  );
}

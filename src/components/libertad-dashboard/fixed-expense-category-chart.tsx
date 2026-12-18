"use client";

import type { FixedMonthlyExpense } from "@/lib/fixed-monthly-expenses";
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { currencyFormatter, percentFormatter } from "./formatting";
import { buildFixedExpenseCategoryChartModel } from "./fixed-expense-category-chart-model";

export function FixedExpenseCategoryChart({
  expenses,
  uyuPerUsdRate,
}: {
  expenses: FixedMonthlyExpense[];
  uyuPerUsdRate?: number;
}) {
  const model = buildFixedExpenseCategoryChartModel(expenses, { uyuPerUsdRate });

  if (!model.hasData) {
    return (
      <section className="libertad-soft-panel mt-5 rounded-md p-4">
        <p className="text-sm font-semibold text-stone-800">
          Gastos activos por categoria
        </p>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Activa gastos en USD o carga una cotizacion UYU/USD valida para ver
          su distribucion mensual.
        </p>
        <ConversionWarning count={model.unconvertedCount} />
      </section>
    );
  }

  const chartHeight = Math.max(190, model.points.length * 42 + 30);

  return (
    <figure className="libertad-soft-panel mt-5 rounded-md p-4">
      <figcaption>
        <p className="text-sm font-semibold text-stone-800">
          Gastos activos por categoria
        </p>
        <p className="mt-1 text-sm leading-6 text-stone-600">
          Equivalente mensual en USD, ordenado de mayor a menor.
        </p>
      </figcaption>

      <BarChart
        accessibilityLayer
        data={model.points}
        desc="Gastos fijos mensuales activos agrupados por categoria y expresados en dolares."
        layout="vertical"
        margin={{ bottom: 4, left: 0, right: 20, top: 12 }}
        responsive
        role="img"
        style={{ height: chartHeight, width: "100%" }}
        title="Gastos activos por categoria"
      >
        <CartesianGrid horizontal={false} stroke="var(--grid)" />
        <XAxis
          axisLine={false}
          dataKey="amountUsd"
          tick={{ fill: "var(--muted)", fontSize: 11 }}
          tickFormatter={(value) => currencyFormatter.format(Number(value))}
          tickLine={false}
          type="number"
        />
        <YAxis
          axisLine={false}
          dataKey="label"
          tick={{ fill: "var(--secondary)", fontSize: 12, fontWeight: 600 }}
          tickLine={false}
          type="category"
          width={96}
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
          formatter={(value) => [currencyFormatter.format(Number(value)), "Mensual"]}
        />
        <Bar
          dataKey="amountUsd"
          fill="var(--positive)"
          isAnimationActive={false}
          maxBarSize={22}
          name="Mensual"
          radius={[0, 4, 4, 0]}
        />
      </BarChart>

      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {model.points.map((point) => (
          <li
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md bg-white px-3 py-2"
            key={point.category}
          >
            <span className="truncate text-sm font-medium text-stone-800">
              {point.label}
            </span>
            <span className="shrink-0 text-right">
              <span className="libertad-number block text-sm font-semibold text-stone-950">
                {currencyFormatter.format(point.amountUsd)}
              </span>
              <span className="block text-xs text-stone-500">
                {percentFormatter.format(point.sharePercent)}%
              </span>
            </span>
          </li>
        ))}
      </ul>

      <ConversionWarning count={model.unconvertedCount} />
    </figure>
  );
}

function ConversionWarning({ count }: { count: number }) {
  if (count === 0) {
    return null;
  }

  return (
    <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium leading-5 text-amber-900">
      {count} gasto(s) activo(s) no se incluyen porque falta una conversion a
      USD compatible.
    </p>
  );
}

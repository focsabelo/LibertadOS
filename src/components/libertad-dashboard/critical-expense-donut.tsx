"use client";

import type { ConfirmedTransactionsSummary } from "@/lib/finance";
import { Cell, Pie, PieChart, Tooltip } from "recharts";
import { currencyFormatter, percentFormatter } from "./formatting";
import { buildCriticalExpenseDonutModel } from "./critical-expense-donut-model";

const pointStyles = {
  vivienda: { fill: "var(--positive)", dot: "bg-[var(--positive)]" },
  transporte: { fill: "var(--info)", dot: "bg-[var(--info)]" },
  comida: { fill: "var(--warning)", dot: "bg-[var(--warning)]" },
  resto: { fill: "var(--line)", dot: "bg-[var(--line)]" },
} as const;

export function CriticalExpenseDonut({
  summary,
}: {
  summary: ConfirmedTransactionsSummary;
}) {
  const model = buildCriticalExpenseDonutModel(summary);

  if (!model.hasData) {
    return (
      <section className="libertad-soft-panel rounded-md p-4">
        <p className="text-sm font-semibold text-stone-800">
          Composicion del gasto mensual
        </p>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Confirma gastos o carga gastos fijos para ver vivienda, transporte,
          comida y el resto del mes.
        </p>
      </section>
    );
  }

  const visiblePoints = model.points.filter((point) => point.amount > 0);

  return (
    <figure className="libertad-soft-panel rounded-md p-4">
      <figcaption>
        <p className="text-sm font-semibold text-stone-800">
          Composicion del gasto mensual
        </p>
        <p className="mt-1 text-sm leading-6 text-stone-600">
          Prioriza vivienda, transporte y comida sin perder de vista el resto.
        </p>
      </figcaption>

      <div className="relative mt-2 min-w-0">
        <PieChart
          accessibilityLayer
          desc="Distribucion del gasto mensual entre vivienda, transporte, comida y resto."
          responsive
          role="img"
          style={{ height: 240, width: "100%" }}
          title="Composicion del gasto mensual"
        >
          <Pie
            cornerRadius={4}
            data={visiblePoints}
            dataKey="amount"
            innerRadius="58%"
            nameKey="label"
            outerRadius="82%"
            paddingAngle={2}
            stroke="var(--surface)"
            strokeWidth={2}
          >
            {visiblePoints.map((point) => (
              <Cell fill={pointStyles[point.kind].fill} key={point.kind} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--line)",
              borderRadius: "0.375rem",
              boxShadow: "0 8px 24px rgb(27 23 15 / 0.08)",
              color: "var(--foreground)",
              fontSize: "0.75rem",
            }}
            formatter={(value, name) => [
              currencyFormatter.format(Number(value)),
              name,
            ]}
          />
        </PieChart>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <div className="text-center">
            <p className="text-xs font-semibold text-stone-500">Total mensual</p>
            <p className="libertad-number mt-1 text-base font-semibold text-stone-950">
              {currencyFormatter.format(model.totalAmount)}
            </p>
          </div>
        </div>
      </div>

      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {model.points.map((point) => (
          <li
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md bg-white px-3 py-2"
            key={point.kind}
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className={`size-2.5 shrink-0 rounded-sm ${pointStyles[point.kind].dot}`}
              />
              <span className="truncate text-sm font-medium text-stone-800">
                {point.label}
              </span>
            </div>
            <div className="shrink-0 text-right">
              <p className="libertad-number text-sm font-semibold text-stone-950">
                {currencyFormatter.format(point.amount)}
              </p>
              <p className="text-xs text-stone-500">
                {percentFormatter.format(point.sharePercent)}%
              </p>
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}

"use client";

import { Cell, Pie, PieChart, Tooltip } from "recharts";

import { currencyFormatter, percentFormatter } from "./formatting";
import {
  buildStockPortfolioDonutModel,
  type StockPortfolioDonutInput,
} from "./stock-portfolio-donut-model";

const sliceColors = [
  "var(--slice-first)",
  "var(--positive)",
  "var(--slice-third)",
  "var(--slice-fourth)",
  "var(--slice-fifth)",
  "var(--chart-neutral)",
  "var(--line)",
] as const;

export function StockPortfolioDonut({
  positions,
}: {
  positions: StockPortfolioDonutInput[];
}) {
  const model = buildStockPortfolioDonutModel(positions);

  if (!model.hasData) {
    return (
      <figure className="libertad-surface rounded-lg p-5 sm:p-6">
        <figcaption>
          <h3 className="text-lg font-semibold text-stone-950">
            Composición de la cartera
          </h3>
          <p className="mt-1 text-sm leading-6 text-stone-600">
            Carga una posición con valor actual para ver su distribución.
          </p>
        </figcaption>
      </figure>
    );
  }

  return (
    <figure className="libertad-surface rounded-lg p-5 sm:p-6">
      <figcaption>
        <h3 className="text-lg font-semibold text-stone-950">
          Composición de la cartera
        </h3>
        <p className="mt-1 text-sm leading-6 text-stone-600">
          Peso de cada ETF o acción sobre el valor actual.
        </p>
      </figcaption>

      <div className="relative mt-2 min-w-0">
        <PieChart
          accessibilityLayer
          desc="Distribución del valor actual de la cartera entre sus principales posiciones."
          responsive
          role="img"
          style={{ height: 260, width: "100%" }}
          title="Composición de la cartera de bolsa"
        >
          <Pie
            cornerRadius={4}
            data={model.points}
            dataKey="amount"
            innerRadius="60%"
            nameKey="label"
            outerRadius="84%"
            paddingAngle={2}
            stroke="var(--surface)"
            strokeWidth={2}
          >
            {model.points.map((point, index) => (
              <Cell
                fill={sliceColors[index % sliceColors.length]}
                key={point.id}
              />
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
            <p className="text-xs font-semibold text-stone-500">Valor actual</p>
            <p className="libertad-number mt-1 text-base font-semibold text-stone-950">
              {currencyFormatter.format(model.totalValue)}
            </p>
          </div>
        </div>
      </div>

      <ul className="mt-1 grid gap-2 sm:grid-cols-2">
        {model.points.map((point, index) => (
          <li
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md bg-stone-50 px-3 py-2"
            key={point.id}
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-sm"
                style={{
                  backgroundColor: sliceColors[index % sliceColors.length],
                }}
              />
              <span className="truncate text-sm font-semibold text-stone-800">
                {point.label}
              </span>
            </div>
            <span className="libertad-number text-xs font-semibold text-stone-600">
              {percentFormatter.format(point.sharePercent)}%
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

"use client";

import type { OwnedBusiness } from "@/lib/finance";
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
import { buildOwnedBusinessResultsChartModel } from "./owned-business-results-chart-model";

const compactCurrencyFormatter = new Intl.NumberFormat("es-UY", {
  currency: "USD",
  maximumFractionDigits: 1,
  notation: "compact",
  style: "currency",
});

export function OwnedBusinessResultsChart({
  businesses,
}: {
  businesses: OwnedBusiness[];
}) {
  const model = buildOwnedBusinessResultsChartModel(businesses);

  if (businesses.length === 0) {
    return null;
  }

  if (!model.hasData) {
    return (
      <section className="libertad-surface rounded-lg p-5 sm:p-6">
        <h3 className="text-lg font-semibold text-stone-950">
          Resultado mensual por negocio
        </h3>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Carga ingresos o costos mensuales en las fichas para comparar el
          resultado de cada negocio.
        </p>
      </section>
    );
  }

  const chartHeight = Math.max(230, model.points.length * 72 + 48);

  return (
    <figure className="libertad-surface rounded-lg p-5 sm:p-6">
      <figcaption>
        <h3 className="text-lg font-semibold text-stone-950">
          Resultado mensual por negocio
        </h3>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-stone-600">
          Compara ingresos, costos y ganancia o perdida operativa sin mezclar
          estos valores con tu patrimonio personal.
        </p>
      </figcaption>

      <BarChart
        accessibilityLayer
        data={model.points}
        desc="Comparacion mensual de ingresos, costos y ganancia o perdida para cada negocio propio."
        layout="vertical"
        margin={{ bottom: 4, left: 0, right: 18, top: 16 }}
        responsive
        role="img"
        style={{ height: chartHeight, width: "100%" }}
        title="Resultado mensual por negocio"
      >
        <CartesianGrid horizontal={false} stroke="#e7e5e4" strokeDasharray="3 3" />
        <XAxis
          axisLine={false}
          tick={{ fill: "#78716c", fontSize: 11 }}
          tickFormatter={(value) => compactCurrencyFormatter.format(Number(value))}
          tickLine={false}
          type="number"
        />
        <YAxis
          axisLine={false}
          dataKey="label"
          tick={{ fill: "#44403c", fontSize: 12, fontWeight: 600 }}
          tickLine={false}
          type="category"
          width={118}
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
          cursor={{ fill: "#f5f5f4" }}
          formatter={(value, name) => [
            formatSignedCurrency(Number(value), String(name) === "Resultado"),
            String(name),
          ]}
        />
        <ReferenceLine stroke="#78716c" x={0} />
        <Bar
          dataKey="revenue"
          fill="#047857"
          isAnimationActive={false}
          maxBarSize={16}
          name="Ingresos"
          radius={3}
        />
        <Bar
          dataKey="costs"
          fill="#d97706"
          isAnimationActive={false}
          maxBarSize={16}
          name="Costos"
          radius={3}
        />
        <Bar
          dataKey="profit"
          isAnimationActive={false}
          maxBarSize={16}
          name="Resultado"
          radius={3}
        >
          {model.points.map((point) => (
            <Cell
              fill={point.profit >= 0 ? "#0369a1" : "#b91c1c"}
              key={point.id}
            />
          ))}
        </Bar>
      </BarChart>

      <ul className="mt-3 grid gap-2 sm:grid-cols-3">
        <ResultLegend
          label="Ingresos totales"
          tone="bg-emerald-700"
          value={model.totalRevenue}
        />
        <ResultLegend
          label="Costos totales"
          tone="bg-amber-600"
          value={model.totalCosts}
        />
        <ResultLegend
          label="Resultado total"
          tone={model.totalProfit >= 0 ? "bg-sky-700" : "bg-red-700"}
          value={model.totalProfit}
          signed
        />
      </ul>
    </figure>
  );
}

function ResultLegend({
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
    <li className="flex items-center justify-between gap-3 rounded-md bg-stone-50 px-3 py-2">
      <span className="flex min-w-0 items-center gap-2 text-sm text-stone-700">
        <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-sm ${tone}`} />
        <span className="truncate">{label}</span>
      </span>
      <span className="libertad-number shrink-0 text-sm font-semibold text-stone-950">
        {formatSignedCurrency(value, signed)}
      </span>
    </li>
  );
}

function formatSignedCurrency(value: number, signed: boolean) {
  const formatted = currencyFormatter.format(Math.abs(value));

  if (value < 0) {
    return `-${formatted}`;
  }

  if (signed && value > 0) {
    return `+${formatted}`;
  }

  return formatted;
}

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

      <ul className="mt-5 grid gap-2 sm:grid-cols-3">
        <ResultLegend
          label="Ingresos totales"
          tone="bg-[var(--positive)]"
          value={model.totalRevenue}
        />
        <ResultLegend
          label="Costos totales"
          tone="bg-[var(--warning)]"
          value={model.totalCosts}
        />
        <ResultLegend
          label="Resultado total"
          tone={model.totalProfit >= 0 ? "bg-[var(--info)]" : "bg-[var(--negative)]"}
          value={model.totalProfit}
          signed
        />
      </ul>

      <div className="mt-5 grid gap-4">
        {model.points.map((business) => (
          <BusinessResultPanel
            business={business}
            key={business.id}
            scaleMax={model.scaleMax}
          />
        ))}
      </div>
    </figure>
  );
}

function BusinessResultPanel({
  business,
  scaleMax,
}: {
  business: {
    id: string;
    label: string;
    revenue: number;
    costs: number;
    profit: number;
  };
  scaleMax: number;
}) {
  const metrics = [
    { key: "revenue", label: "Ingresos", value: business.revenue, fill: "var(--positive)" },
    { key: "costs", label: "Costos", value: business.costs, fill: "var(--warning)" },
    {
      key: "profit",
      label: "Resultado",
      value: business.profit,
      fill: business.profit >= 0 ? "var(--info)" : "var(--negative)",
    },
  ];

  return (
    <article
      className={`rounded-md border border-stone-200 border-l-4 bg-stone-50 p-4 ${
        business.profit >= 0 ? "border-l-sky-700" : "border-l-red-700"
      }`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h4 className="text-base font-semibold text-stone-950">
          {business.label}
        </h4>
        <p
          className={`libertad-number text-sm font-semibold ${
            business.profit >= 0 ? "text-sky-800" : "text-red-800"
          }`}
        >
          Resultado {formatSignedCurrency(business.profit, true)} / mes
        </p>
      </div>

      <BarChart
        accessibilityLayer
        data={metrics}
        desc={`Ingresos, costos y resultado mensual de ${business.label}.`}
        layout="vertical"
        margin={{ bottom: 0, left: 0, right: 12, top: 10 }}
        responsive
        role="img"
        style={{ height: 170, width: "100%" }}
        title={`Resultado mensual de ${business.label}`}
      >
        <CartesianGrid horizontal={false} stroke="var(--grid)" strokeDasharray="3 3" />
        <XAxis
          axisLine={false}
          domain={[-scaleMax, scaleMax]}
          tick={{ fill: "var(--muted)", fontSize: 10 }}
          tickFormatter={(value) => compactCurrencyFormatter.format(Number(value))}
          tickLine={false}
          type="number"
        />
        <YAxis
          axisLine={false}
          dataKey="label"
          tick={{ fill: "var(--secondary)", fontSize: 11, fontWeight: 600 }}
          tickLine={false}
          type="category"
          width={76}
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
          formatter={(value) => [formatSignedCurrency(Number(value), true), "Mensual"]}
        />
        <ReferenceLine stroke="var(--muted)" x={0} />
        <Bar dataKey="value" isAnimationActive={false} maxBarSize={18} radius={3}>
          {metrics.map((metric) => (
            <Cell fill={metric.fill} key={metric.key} />
          ))}
        </Bar>
      </BarChart>
    </article>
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

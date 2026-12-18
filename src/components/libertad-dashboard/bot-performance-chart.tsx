"use client";

import type { BotOpera24hsAnalysis } from "@/lib/finance";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { currencyFormatter } from "./formatting";
import { buildBotPerformanceChartModel } from "./bot-performance-chart-model";

const compactCurrencyFormatter = new Intl.NumberFormat("es-UY", {
  currency: "USD",
  maximumFractionDigits: 1,
  notation: "compact",
  style: "currency",
});

export function BotPerformanceChart({
  analysis,
}: {
  analysis: BotOpera24hsAnalysis;
}) {
  const model = buildBotPerformanceChartModel(analysis.history);

  if (!model.hasData) {
    return (
      <section className="mt-4 rounded-md border border-dashed border-stone-300 bg-white p-4">
        <p className="text-sm font-semibold text-stone-900">
          Evolucion mensual
        </p>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Confirma al menos un mes para comparar resultados y capital
          operativo.
        </p>
      </section>
    );
  }

  return (
    <figure className="mt-4 rounded-md border border-stone-200 bg-white p-4 sm:p-5">
      <figcaption className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-stone-950">
            Evolucion mensual
          </p>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-stone-600">
            Las barras muestran ganancia o perdida de cada mes. La linea sigue
            el capital que ya esta operativo dentro del bot.
          </p>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold text-stone-600">
          <LegendItem color="bg-[var(--positive)]" label="Resultado positivo" />
          <LegendItem color="bg-[var(--negative)]" label="Resultado negativo" />
          <LegendItem color="bg-[var(--info)]" label="Capital operativo" line />
        </div>
      </figcaption>

      <div className="mt-4 min-w-0">
        <ComposedChart
          accessibilityLayer
          data={model.points}
          desc="Barras mensuales de resultados positivos y negativos, con una linea de capital operativo."
          margin={{ bottom: 4, left: 0, right: 0, top: 8 }}
          responsive
          role="img"
          style={{ height: 280, width: "100%" }}
          title="Evolucion mensual del bot"
        >
          <CartesianGrid stroke="var(--grid)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            axisLine={false}
            dataKey="label"
            minTickGap={18}
            tick={{ fill: "var(--muted)", fontSize: 12 }}
            tickLine={false}
          />
          <YAxis
            axisLine={false}
            tick={{ fill: "var(--muted)", fontSize: 11 }}
            tickFormatter={formatCompactCurrency}
            tickLine={false}
            width={62}
            yAxisId="result"
          />
          <YAxis
            axisLine={false}
            orientation="right"
            tick={{ fill: "var(--info)", fontSize: 11 }}
            tickFormatter={formatCompactCurrency}
            tickLine={false}
            width={62}
            yAxisId="capital"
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
            formatter={(value, name) => [
              currencyFormatter.format(Number(value)),
              name,
            ]}
            labelFormatter={(label) => `Mes ${label}`}
          />
          <ReferenceLine stroke="var(--chart-neutral)" y={0} yAxisId="result" />
          <Bar
            dataKey="result"
            maxBarSize={38}
            name="Resultado"
            radius={[4, 4, 0, 0]}
            yAxisId="result"
          >
            {model.points.map((point) => (
              <Cell
                fill={point.result >= 0 ? "var(--positive)" : "var(--negative)"}
                key={point.month}
              />
            ))}
          </Bar>
          <Line
            activeDot={{ fill: "var(--surface)", r: 5, stroke: "var(--info)", strokeWidth: 2 }}
            dataKey="operationalCapital"
            dot={{ fill: "var(--surface)", r: 3, stroke: "var(--info)", strokeWidth: 2 }}
            name="Capital operativo"
            stroke="var(--info)"
            strokeWidth={2.5}
            type="monotone"
            yAxisId="capital"
          />
        </ComposedChart>
      </div>
    </figure>
  );
}

function LegendItem({
  color,
  label,
  line = false,
}: {
  color: string;
  label: string;
  line?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className={`${color} ${line ? "h-0.5 w-4" : "size-2.5 rounded-sm"}`}
      />
      {label}
    </span>
  );
}

function formatCompactCurrency(value: number) {
  return compactCurrencyFormatter.format(value);
}

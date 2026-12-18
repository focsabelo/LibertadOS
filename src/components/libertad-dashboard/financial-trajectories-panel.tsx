"use client";

import { useState } from "react";
import {
  analyzeAccumulationDistributionTrajectory,
  DEFAULT_TRAJECTORY_ANNUAL_YIELD_PERCENT,
} from "@/lib/finance";
import {
  inputClass,
  inputShellClass,
} from "@/components/libertad-dashboard/form-styles";
import { MetricCard } from "@/components/libertad-dashboard/shared-components";

const preciseCurrencyFormatter = new Intl.NumberFormat("es-UY", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

export function FinancialTrajectoriesPanel({
  investedCapital,
}: {
  investedCapital: number;
}) {
  const [annualYieldPercent, setAnnualYieldPercent] = useState(
    DEFAULT_TRAJECTORY_ANNUAL_YIELD_PERCENT,
  );
  const trajectory = analyzeAccumulationDistributionTrajectory({
    investedCapital,
    annualYieldPercent,
  });
  const isAccumulating = trajectory.phase === "accumulation";

  return (
    <section className="libertad-surface rounded-lg p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-emerald-800">
            Trayectorias financieras posibles
          </p>
          <h2 className="mt-1 text-xl font-semibold text-stone-950">
            Acumulacion y distribucion desde US$450K
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
            Una alternativa para explorar sin cambiar tu Roadmap ni tu politica
            actual. Primero acumular capital invertido; despues distribuirlo y
            usar el rendimiento generado como ingreso para vivir.
          </p>
        </div>
        <span
          className={`inline-flex min-h-9 shrink-0 items-center rounded-md border px-3 text-sm font-semibold ${
            isAccumulating
              ? "border-amber-200 bg-amber-50 text-amber-950"
              : "border-emerald-200 bg-emerald-50 text-emerald-950"
          }`}
        >
          {isAccumulating
            ? "Escenario · acumulacion"
            : "Escenario · distribucion"}
        </span>
      </div>

      <ol className="mt-6 grid overflow-hidden rounded-lg border border-stone-200 bg-white sm:grid-cols-2">
        <TrajectoryPhase
          active={isAccumulating}
          eyebrow="Fase 01"
          title="Acumular"
          description="Mantener la acumulacion hasta alcanzar US$450.000 de capital invertido confirmado."
        />
        <TrajectoryPhase
          active={!isAccumulating}
          eyebrow="Fase 02"
          title="Distribuir"
          description="Reorganizar el capital en tres bloques y vivir del rendimiento que efectivamente produzcan."
        />
      </ol>

      <div className="mt-5 rounded-lg border border-stone-200 bg-white p-4">
        <div className="flex items-center justify-between gap-4 text-sm">
          <span className="font-medium text-stone-600">
            Avance hacia US$450.000 invertidos
          </span>
          <span className="libertad-number font-semibold text-stone-950">
            {trajectory.progressPercent}%
          </span>
        </div>
        <div
          aria-label={`Avance de esta trayectoria: ${trajectory.progressPercent}%`}
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={trajectory.progressPercent}
          className="libertad-meter mt-3 h-3"
          role="progressbar"
        >
          <div
            className="h-full rounded-full bg-[var(--positive)]"
            style={{ width: `${trajectory.progressPercent}%` }}
          />
        </div>
        <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-stone-500">
          <span>
            Hoy:{" "}
            <strong className="libertad-number font-semibold text-stone-700">
              {preciseCurrencyFormatter.format(
                trajectory.currentInvestedCapital,
              )}
            </strong>
          </span>
          <span>
            {isAccumulating
              ? `Faltan ${preciseCurrencyFormatter.format(trajectory.distanceToTarget)}`
              : "Hito alcanzado en este escenario"}
          </span>
        </div>
      </div>

      <div className="mt-7 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-stone-950">
            Distribucion al comenzar la fase 02
          </p>
          <p className="mt-1 text-xs leading-5 text-stone-500">
            {isAccumulating
              ? "Vista previa calculada sobre US$450.000."
              : "Calculada sobre tu capital invertido actual."}
          </p>
        </div>
        <p className="libertad-number text-sm font-semibold text-stone-700">
          Base {preciseCurrencyFormatter.format(trajectory.scenarioBase)}
        </p>
      </div>

      <div className="mt-3 divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white px-4">
        {trajectory.allocations.map((allocation) => (
          <AllocationRow
            key={allocation.id}
            amount={allocation.amount}
            label={allocation.label}
            percent={allocation.percent}
          />
        ))}
      </div>

      <div className="mt-7 grid gap-5 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] lg:items-end">
        <label className="grid gap-2">
          <span className="text-xs font-semibold text-stone-600">
            Rendimiento anual supuesto para vivir
          </span>
          <div className={inputShellClass}>
            <input
              autoComplete="off"
              className={inputClass}
              inputMode="decimal"
              max="100"
              min="0"
              step="0.1"
              type="number"
              value={annualYieldPercent}
              onChange={(event) =>
                setAnnualYieldPercent(normalizePercent(event.target.value))
              }
            />
            <span className="ml-2 text-sm font-semibold text-stone-500">%</span>
          </div>
        </label>

        <div className="libertad-card-grid grid gap-3">
          <MetricCard
            label="Ingreso mensual simulado"
            value={preciseCurrencyFormatter.format(trajectory.monthlyIncome)}
            detail="Equivalente mensual antes de costos e impuestos."
            tone="green"
          />
          <MetricCard
            label="Ingreso anual simulado"
            value={preciseCurrencyFormatter.format(trajectory.annualIncome)}
            detail={`${trajectory.annualYieldPercent}% sobre la base distribuida.`}
            tone="blue"
          />
        </div>
      </div>

      <p className="mt-6 border-t border-stone-200 pt-4 text-xs leading-5 text-stone-500">
        Esta es una trayectoria posible, no una recomendacion ni una promesa de
        rentabilidad. No incluye impuestos, comisiones, inflacion, vacancia o
        variaciones de mercado; tampoco crea movimientos ni cambia datos reales.
      </p>
    </section>
  );
}

function TrajectoryPhase({
  active,
  eyebrow,
  title,
  description,
}: {
  active: boolean;
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <li
      className={`min-h-32 p-4 sm:p-5 ${
        active ? "bg-stone-950 text-white" : "bg-white text-stone-950"
      }`}
    >
      <p
        className={`text-xs font-semibold tracking-wide ${
          active ? "text-emerald-300" : "text-stone-500"
        }`}
      >
        {eyebrow} {active ? "· fase actual" : ""}
      </p>
      <p className="mt-2 text-base font-semibold">{title}</p>
      <p
        className={`mt-1 max-w-md text-sm leading-6 ${
          active ? "text-stone-300" : "text-stone-600"
        }`}
      >
        {description}
      </p>
    </li>
  );
}

function AllocationRow({
  label,
  percent,
  amount,
}: {
  label: string;
  percent: number;
  amount: number;
}) {
  return (
    <div className="grid min-h-16 grid-cols-[1fr_auto] items-center gap-x-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-stone-800">{label}</p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-100">
          <div
            className="h-full rounded-full bg-[var(--positive)]"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
      <div className="text-right">
        <p className="libertad-number text-sm font-semibold text-stone-950">
          {percent}%
        </p>
        <p className="libertad-number mt-0.5 text-xs text-stone-500">
          {preciseCurrencyFormatter.format(amount)}
        </p>
      </div>
    </div>
  );
}

function normalizePercent(value: string) {
  const parsedValue = Number(value);

  return Number.isFinite(parsedValue)
    ? Math.max(0, Math.min(100, parsedValue))
    : 0;
}

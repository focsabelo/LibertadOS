"use client";

import { useState } from "react";
import {
  analyzePartialWithdrawal,
  DEFAULT_PARTIAL_WITHDRAWAL_PERCENT,
  DEFAULT_WORK_REINVESTMENT_PERCENT,
} from "@/lib/finance";
import {
  inputClass,
  inputShellClass,
} from "@/components/libertad-dashboard/form-styles";
import { MetricCard } from "@/components/libertad-dashboard/shared-components";
import { percentFormatter } from "@/components/libertad-dashboard/formatting";

const preciseCurrencyFormatter = new Intl.NumberFormat("es-UY", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

export function PartialWithdrawalPanel({
  netWorth,
  investedCapital,
  monthlyWorkIncome,
  policyActive,
  onActivatePolicy,
}: {
  netWorth: number;
  investedCapital: number;
  monthlyWorkIncome: number;
  policyActive: boolean;
  onActivatePolicy: (
    annualWithdrawalPercent: number,
    workReinvestmentPercent: number,
  ) => void;
}) {
  const [annualWithdrawalPercent, setAnnualWithdrawalPercent] = useState(
    DEFAULT_PARTIAL_WITHDRAWAL_PERCENT,
  );
  const [workReinvestmentPercent, setWorkReinvestmentPercent] = useState(
    DEFAULT_WORK_REINVESTMENT_PERCENT,
  );
  const analysis = analyzePartialWithdrawal({
    netWorth,
    investedCapital,
    monthlyWorkIncome,
    annualWithdrawalPercent,
    workReinvestmentPercent,
  });

  return (
    <section className="libertad-surface rounded-lg p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-emerald-800">
            Simulador de retiro parcial
          </p>
          <h2 className="mt-1 text-xl font-semibold text-stone-950">
            Evaluar desde US$500K, sin ejecutar nada
          </h2>
          <p className="mt-2 text-sm leading-6 text-stone-600">
            El patrimonio habilita la evaluacion. El retiro se calcula solo
            sobre capital de inversiones para no tratar activos iliquidos como
            dinero disponible.
          </p>
        </div>
        <span
          className={`inline-flex min-h-9 shrink-0 items-center rounded-md border px-3 text-sm font-semibold ${
            analysis.isEvaluationUnlocked
              ? "border-emerald-200 bg-emerald-50 text-emerald-950"
              : "border-amber-200 bg-amber-50 text-amber-950"
          }`}
        >
          {analysis.isEvaluationUnlocked
            ? "Habilitado para evaluar"
            : "Bloqueado para evaluar"}
        </span>
      </div>

      {!analysis.isEvaluationUnlocked ? (
        <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
          Faltan {preciseCurrencyFormatter.format(analysis.distanceToEvaluationMilestone)} de
          patrimonio para alcanzar el hito. Los valores siguientes son solo un
          escenario anticipado.
        </p>
      ) : null}

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <PercentField
          label="Retiro anual simulado"
          value={annualWithdrawalPercent}
          onChange={setAnnualWithdrawalPercent}
        />
        <PercentField
          label="Ingreso laboral a reinvertir"
          value={workReinvestmentPercent}
          onChange={setWorkReinvestmentPercent}
        />
      </div>

      <div className="libertad-card-grid mt-5 grid gap-3">
        <MetricCard
          label="Retiro mensual simulado"
          value={preciseCurrencyFormatter.format(analysis.monthlyWithdrawal)}
          detail={`${preciseCurrencyFormatter.format(analysis.annualWithdrawal)} al ano.`}
          tone="green"
        />
        <MetricCard
          label="Base retirable"
          value={preciseCurrencyFormatter.format(analysis.withdrawalBase)}
          detail="Capital de inversiones, no patrimonio total."
          tone="blue"
        />
        <MetricCard
          label="Reinversion mensual del trabajo"
          value={preciseCurrencyFormatter.format(
            analysis.monthlyWorkReinvestment,
          )}
          detail={`${preciseCurrencyFormatter.format(analysis.annualWorkReinvestment)} al ano.`}
        />
      </div>

      <div className="mt-5 rounded-md border border-stone-200 bg-stone-50 p-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-stone-950">
              Meta ampliada
            </p>
            <p className="mt-1 text-xs leading-5 text-stone-600">
              US$1.000.000 de patrimonio como margen adicional de seguridad.
            </p>
          </div>
          <span className="libertad-number text-lg font-semibold text-stone-950">
            {percentFormatter.format(analysis.extendedGoalProgressPercent)}%
          </span>
        </div>
        <div
          aria-label={`Progreso hacia la meta ampliada ${percentFormatter.format(analysis.extendedGoalProgressPercent)}%`}
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={analysis.extendedGoalProgressPercent}
          className="libertad-meter mt-3 h-3"
          role="progressbar"
        >
          <div
            className="h-full rounded-full bg-stone-700"
            style={{ width: `${analysis.extendedGoalProgressPercent}%` }}
          />
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t border-stone-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-3xl text-xs leading-5 text-stone-500">
          No incluye impuestos, comisiones, inflacion, rentabilidad futura ni
          duracion de cartera. Es una simulacion descriptiva: no crea movimientos
          ni presenta el 5% como una tasa segura.
        </p>
        <button
          className="min-h-11 shrink-0 rounded-md bg-stone-950 px-4 text-sm font-semibold text-white transition-colors hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 active:translate-y-px"
          type="button"
          onClick={() =>
            onActivatePolicy(
              analysis.annualWithdrawalPercent,
              analysis.workReinvestmentPercent,
            )
          }
        >
          {policyActive
            ? "Actualizar regla de Politica"
            : "Activar como regla de Politica"}
        </button>
      </div>
    </section>
  );
}

function PercentField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="grid gap-2">
      <span className="text-xs font-semibold text-stone-600">{label}</span>
      <div className={inputShellClass}>
        <input
          autoComplete="off"
          className={inputClass}
          inputMode="decimal"
          max="100"
          min="0"
          step="0.1"
          type="number"
          value={value}
          onChange={(event) => onChange(normalizePercent(event.target.value))}
        />
        <span className="ml-2 text-sm font-semibold text-stone-500">%</span>
      </div>
    </label>
  );
}

function normalizePercent(value: string) {
  const parsedValue = Number(value);

  return Number.isFinite(parsedValue)
    ? Math.max(0, Math.min(100, parsedValue))
    : 0;
}

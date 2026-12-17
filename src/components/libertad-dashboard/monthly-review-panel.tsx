"use client";

import { useState, type MouseEventHandler } from "react";
import { FinancialMarginAllocationChart } from "./financial-margin-allocation-chart";
import {
  exactCurrencyFormatter,
  fixedPercentFormatter,
  percentFormatter,
} from "./formatting";
import { MarginBreakdown } from "./margin-breakdown";
import {
  MonthlyReviewComparison,
  MonthlyReviewTrend,
} from "./monthly-review-trend";
import {
  buildAvailableMarginUsage,
  buildAvailableMonthlyDetail,
  buildMonthlyExpenseClassification,
  buildMonthlyExpenseExceptions,
  buildMonthlyExpensesSummary,
  buildMonthlyIncomeDetail,
  buildMonthlyReviewAlerts,
  buildMonthlyReviewOperationalFacts,
  buildMonthlyReviewTrendModel,
  monthlyReviewMonthLabel,
} from "./monthly-review-trend-model";
import {
  analyzeIncomeDistribution,
  incomeDistributionSegmentColor,
  type IncomeDistributionBucket,
} from "../../lib/income-distribution";
import type {
  FinancialMarginAnalysis,
  MonthlyReviewAnalysis,
  MonthlyReviewTransaction,
} from "../../lib/finance";

type Props = {
  analysis: MonthlyReviewAnalysis;
  margin: FinancialMarginAnalysis;
  transactions: MonthlyReviewTransaction[];
  incomeDistribution?: readonly IncomeDistributionBucket[];
  onNavigate?: MouseEventHandler<HTMLAnchorElement>;
};

export function MonthlyReviewPanel({
  analysis,
  margin,
  transactions,
  incomeDistribution = [],
  onNavigate,
}: Props) {
  const hasMonthFlowData =
    analysis.hasConfirmedData ||
    margin.marginIncomeSource !== "none" ||
    margin.monthlyBurnRate > 0;
  const alerts = hasMonthFlowData ? buildMonthlyReviewAlerts(margin) : [];
  const detailFacts = hasMonthFlowData
    ? buildMonthlyReviewOperationalFacts({ analysis, margin })
    : [];
  const incomeDetail = buildMonthlyIncomeDetail({
    hasMonthFlowData,
    marginIncomeSource: margin.marginIncomeSource,
  });
  const expensesSummary = buildMonthlyExpensesSummary({
    hasMonthFlowData,
    analysis,
    margin,
  });
  const availableDetail = buildAvailableMonthlyDetail({
    hasMonthFlowData,
    availableMonthlyMargin: margin.availableMonthlyMargin,
  });
  const marginUsage = buildAvailableMarginUsage({
    hasMonthFlowData,
    availableMonthlyMargin: margin.availableMonthlyMargin,
    investmentAmount: analysis.investmentAmount,
  });
  const expenseClassification = buildMonthlyExpenseClassification(margin);
  const expenseExceptions = buildMonthlyExpenseExceptions(analysis);
  const distributionPlan = analyzeIncomeDistribution({
    buckets: incomeDistribution,
    monthlyIncome: analysis.monthlyIncome,
    actualInvestment: analysis.investmentAmount,
  });
  const trendModel = buildMonthlyReviewTrendModel({
    transactions,
    currentMonthKey: analysis.monthKey,
    currentReview: analysis.hasConfirmedData ? analysis : undefined,
  });
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const classificationId = `monthly-review-classification-${analysis.monthKey}`;
  const expenseAnalysisId = `monthly-review-expenses-${analysis.monthKey}`;
  const distributionPlanId = `monthly-review-distribution-plan-${analysis.monthKey}`;
  const detailsId = `monthly-review-details-${analysis.monthKey}`;
  const historyId = `monthly-review-history-${analysis.monthKey}`;
  const marginValueTone = !hasMonthFlowData
    ? "text-stone-950"
    : margin.availableMonthlyMarginTone === "green"
      ? "text-emerald-800"
      : margin.availableMonthlyMarginTone === "red"
        ? "text-red-800"
        : "text-stone-950";
  const availableSurfaceTone = !hasMonthFlowData
    ? "border-stone-200 bg-[var(--surface-quiet)]"
    : margin.availableMonthlyMarginTone === "green"
      ? "border-emerald-800/25 bg-emerald-50/45"
      : margin.availableMonthlyMarginTone === "red"
        ? "border-red-800/25 bg-red-50/50"
        : "border-stone-300/90 bg-[var(--surface-quiet)]";

  return (
    <section className="libertad-surface rounded-lg p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-xl font-semibold tracking-tight text-stone-950">
          Revisión mensual
        </h2>
        <span className="text-sm font-medium text-stone-500 first-letter:uppercase">
          {monthlyReviewMonthLabel(analysis.monthKey)}
        </span>
      </div>

      {alerts.length > 0 ? (
        <ul
          aria-label="Alertas del mes"
          aria-live="polite"
          className="mt-4 grid gap-2"
        >
          {alerts.map((alert) => (
            <li
              key={alert.key}
              className={`rounded-md border px-3 py-2 text-sm font-medium leading-5 ${
                alert.tone === "red"
                  ? "border-red-200 bg-red-50 text-red-950"
                  : "border-amber-200 bg-amber-50 text-amber-950"
              }`}
            >
              {alert.message}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <SummaryTile
          detail={incomeDetail}
          label="Ingresos"
          value={exactCurrencyFormatter.format(analysis.monthlyIncome)}
        />
        <SummaryTile
          detail={expensesSummary.detail}
          label="Gastos del mes"
          value={exactCurrencyFormatter.format(expensesSummary.amount)}
        />
        <SummaryTile
          detail={availableDetail}
          label="Disponible del mes"
          surfaceClassName={availableSurfaceTone}
          value={exactCurrencyFormatter.format(margin.availableMonthlyMargin)}
          valueClassName={marginValueTone}
        />
      </div>

      <dl
        className={`mt-3 grid gap-3.5 rounded-lg border border-stone-200 bg-[var(--surface-quiet)] px-4 py-3.5 sm:px-5 ${
          marginUsage.remainingItem ? "sm:grid-cols-2" : ""
        }`}
      >
        <div className="min-w-0">
          <dt className="text-sm font-medium text-stone-700">
            Inversión realizada
          </dt>
          <dd className="libertad-number mt-1 break-words text-xl font-semibold leading-tight tracking-tight text-stone-950">
            {exactCurrencyFormatter.format(analysis.investmentAmount)}
          </dd>
          {marginUsage.investmentDetail ? (
            <dd className="mt-1 text-xs leading-4 text-stone-600">
              {marginUsage.investmentDetail}
            </dd>
          ) : null}
        </div>
        {marginUsage.remainingItem ? (
          <div className="min-w-0 border-t border-stone-200/90 pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
            <dt className="text-sm font-medium text-stone-700">
              {marginUsage.remainingItem.label}
            </dt>
            <dd className="libertad-number mt-1 break-words text-xl font-semibold leading-tight tracking-tight text-stone-950">
              {marginUsage.remainingItem.value}
            </dd>
            <dd className="mt-1 text-xs leading-4 text-stone-600">
              {marginUsage.remainingItem.detail}
            </dd>
          </div>
        ) : null}
      </dl>

      {hasMonthFlowData ? (
        <>
          <FinancialMarginAllocationChart
            analysis={margin}
            onNavigate={onNavigate}
          />

          <section aria-labelledby={classificationId} className="mt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3
                className="text-base font-semibold text-stone-950"
                id={classificationId}
              >
                Clasificación de gastos
              </h3>
              {expenseClassification.totalOutflow > 0 ? (
                <span className="libertad-number text-xs font-medium text-stone-500">
                  Total {exactCurrencyFormatter.format(expenseClassification.totalOutflow)}
                </span>
              ) : null}
            </div>
            <div
              aria-hidden="true"
              className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-stone-200"
            >
              {expenseClassification.totalOutflow > 0 ? (
                <>
                  <span
                    className="bg-stone-700"
                    style={{
                      width: `${expenseClassification.essentialPercent ?? 0}%`,
                    }}
                  />
                  <span
                    className="bg-amber-500"
                    style={{
                      width: `${expenseClassification.nonEssentialPercent ?? 0}%`,
                    }}
                  />
                </>
              ) : null}
            </div>
            <dl className="mt-3 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <dt className="text-sm text-stone-600">
                  Esenciales
                  {expenseClassification.essentialPercent !== undefined
                    ? ` · ${fixedPercentFormatter.format(expenseClassification.essentialPercent)}%`
                    : ""}
                </dt>
                <dd className="libertad-number mt-1 text-lg font-semibold text-stone-950">
                  {exactCurrencyFormatter.format(
                    expenseClassification.essentialAmount,
                  )}
                </dd>
              </div>
              <div className="min-w-0 text-right">
                <dt className="text-sm text-stone-600">
                  No esenciales
                  {expenseClassification.nonEssentialPercent !== undefined
                    ? ` · ${fixedPercentFormatter.format(expenseClassification.nonEssentialPercent)}%`
                    : ""}
                </dt>
                <dd className="libertad-number mt-1 text-lg font-semibold text-stone-950">
                  {exactCurrencyFormatter.format(
                    expenseClassification.nonEssentialAmount,
                  )}
                </dd>
              </div>
            </dl>
          </section>

          {expenseExceptions.length > 0 ? (
            <section
              aria-labelledby={expenseAnalysisId}
              className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-t border-stone-200 pt-3 text-sm"
            >
              <h3
                className="font-semibold text-stone-800"
                id={expenseAnalysisId}
              >
                Análisis de gastos
              </h3>
              <dl className="flex flex-wrap gap-x-6 gap-y-1">
                {expenseExceptions.map((item) => (
                  <div key={item.key} className="flex items-baseline gap-2">
                    <dt className="text-stone-600">{item.label}</dt>
                    <dd className="libertad-number font-semibold text-stone-950">
                      {item.count}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          {distributionPlan.hasBuckets ? (
            <section
              aria-labelledby={distributionPlanId}
              className="mt-5 border-t border-stone-200 pt-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <h3
                    className="text-base font-semibold text-stone-950"
                    id={distributionPlanId}
                  >
                    Reparto objetivo
                  </h3>
                  {!distributionPlan.isBalanced ? (
                    <span className="text-xs font-medium text-amber-800">
                      Suma {percentFormatter.format(distributionPlan.totalPercent)}%
                    </span>
                  ) : null}
                </div>
                <a
                  className="-my-2 inline-flex min-h-11 items-center rounded-sm px-1 text-xs font-semibold text-emerald-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                  href="#politica-distribucion"
                  onClick={onNavigate}
                >
                  Editar
                </a>
              </div>
              <ul className="mt-3 grid gap-2 text-sm">
                {distributionPlan.buckets.map((bucket, index) => (
                  <li
                    key={bucket.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto_4.5rem] items-baseline gap-x-4"
                  >
                    <span className="flex min-w-0 items-center gap-2.5 text-stone-700">
                      <span
                        aria-hidden="true"
                        className={`size-2.5 shrink-0 rounded-full ${incomeDistributionSegmentColor(bucket.isInvestment, index)}`}
                      />
                      <span className="truncate">{bucket.displayLabel}</span>
                    </span>
                    <span className="libertad-number text-right font-medium text-stone-950">
                      {exactCurrencyFormatter.format(bucket.targetAmount)}
                    </span>
                    <span className="libertad-number text-right text-stone-500">
                      {fixedPercentFormatter.format(bucket.percent)}%
                    </span>
                  </li>
                ))}
              </ul>
              {distributionPlan.investmentComparison ? (
                <p className="libertad-number mt-2.5 text-xs text-stone-600">
                  Inversión real:{" "}
                  {exactCurrencyFormatter.format(
                    distributionPlan.investmentComparison.actualAmount,
                  )}{" "}
                  de{" "}
                  {exactCurrencyFormatter.format(
                    distributionPlan.investmentComparison.targetAmount,
                  )}{" "}
                  objetivo (
                  {distributionPlan.investmentComparison.differenceAmount < 0
                    ? `faltan ${exactCurrencyFormatter.format(Math.abs(distributionPlan.investmentComparison.differenceAmount))}`
                    : distributionPlan.investmentComparison.differenceAmount === 0
                      ? "cumplido"
                      : `+${exactCurrencyFormatter.format(distributionPlan.investmentComparison.differenceAmount)}`}
                  ).
                </p>
              ) : null}
            </section>
          ) : null}

          <div className="mt-5 border-t border-stone-200 pt-1">
            <DisclosureButton
              controlsId={detailsId}
              expanded={detailsOpen}
              label="Ver detalle del cálculo"
              onToggle={() => setDetailsOpen((open) => !open)}
            />
            {detailsOpen ? (
              <div className="grid gap-4 pb-3 pt-2" id={detailsId}>
                <MarginBreakdown
                  analysis={margin}
                  explainExpenses
                  onNavigate={onNavigate}
                />

                {detailFacts.length > 0 ? (
                  <dl className="flex flex-wrap gap-x-6 gap-y-3 border-t border-stone-200 pt-3 text-sm">
                    {detailFacts.map((fact) => (
                      <div key={fact.key} className="min-w-36">
                        <dt className="text-xs font-medium text-stone-600">
                          {fact.label}
                        </dt>
                        <dd className="libertad-number mt-0.5 font-semibold text-stone-950">
                          {fact.value}
                        </dd>
                        {fact.detail ? (
                          <dd className="text-xs leading-4 text-stone-500">
                            {fact.detail}
                          </dd>
                        ) : null}
                      </div>
                    ))}
                  </dl>
                ) : null}

                <div className="grid gap-1 text-xs leading-5 text-stone-600">
                  {analysis.fixedExpensesOutsideNotes > 0 ? (
                    <p>
                      Gastos del mes incluye{" "}
                      {exactCurrencyFormatter.format(
                        analysis.fixedExpensesOutsideNotes,
                      )}{" "}
                      de gastos fijos activos que todavía no figuran anotados en
                      Notas.
                    </p>
                  ) : null}
                  <p>
                    Esenciales:{" "}
                    {expenseClassification.includesDebt
                      ? "vivienda, transporte, comida, servicios, salud, seguros, impuestos y cuotas de deuda."
                      : "vivienda, transporte, comida, servicios, salud, seguros e impuestos."}
                  </p>
                  {!distributionPlan.hasBuckets ? (
                    <p>
                      ¿Querés definir tus porcentajes de reparto del ingreso?{" "}
                      <a
                        className="rounded-sm font-semibold text-emerald-800 underline decoration-emerald-700/40 underline-offset-4 hover:decoration-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                        href="#politica-distribucion"
                        onClick={onNavigate}
                      >
                        Configurar en Política
                      </a>
                      .
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </>
      ) : (
        <div className="mt-5 rounded-md border border-dashed border-stone-300 bg-stone-50 p-4 text-sm leading-6 text-stone-700">
          No hay ingresos ni movimientos reales para este mes. Cargá tus ingresos
          y gastos en Notas (o un sueldo de referencia en Configuración).
        </div>
      )}

      {analysis.hasConfirmedData || trendModel.hasData ? (
        <div
          className={`${hasMonthFlowData ? "" : "mt-5 "}border-t border-stone-200 pt-1`}
        >
          <DisclosureButton
            controlsId={historyId}
            expanded={historyOpen}
            label="Evolución y comparación histórica"
            onToggle={() => setHistoryOpen((open) => !open)}
          />
          {historyOpen ? (
            <div className="grid gap-5 pb-2 pt-2" id={historyId}>
              <MonthlyReviewTrend
                currentMonthKey={analysis.monthKey}
                model={trendModel}
              />
              <MonthlyReviewComparison
                comparison={trendModel.comparison}
                previousMonthKey={trendModel.previousMonthKey}
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function SummaryTile({
  label,
  value,
  detail,
  surfaceClassName = "border-stone-200 bg-white",
  valueClassName = "text-stone-950",
}: {
  label: string;
  value: string;
  detail?: string;
  surfaceClassName?: string;
  valueClassName?: string;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col rounded-lg border px-4 py-3.5 sm:px-5 sm:py-4 ${surfaceClassName}`}
    >
      <p className="text-sm font-medium text-stone-700">{label}</p>
      <p
        className={`libertad-number mt-2 break-words text-2xl font-semibold leading-tight tracking-tight ${valueClassName}`}
      >
        {value}
      </p>
      {detail ? (
        <p className="mt-1.5 text-xs leading-4 text-stone-600">{detail}</p>
      ) : null}
    </div>
  );
}

function DisclosureButton({
  label,
  expanded,
  controlsId,
  onToggle,
}: {
  label: string;
  expanded: boolean;
  controlsId: string;
  onToggle: () => void;
}) {
  return (
    <button
      aria-controls={controlsId}
      aria-expanded={expanded}
      className="flex min-h-12 w-full items-center justify-between gap-4 rounded-md px-1 py-2 text-left text-base font-semibold text-stone-900 transition-colors hover:text-stone-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
      type="button"
      onClick={onToggle}
    >
      <span>{label}</span>
      <svg
        aria-hidden="true"
        className={`size-4 shrink-0 text-stone-500 transition-transform motion-reduce:transition-none ${
          expanded ? "rotate-90" : ""
        }`}
        fill="none"
        viewBox="0 0 16 16"
      >
        <path
          d="M6 3.5L10.5 8L6 12.5"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.6"
        />
      </svg>
    </button>
  );
}

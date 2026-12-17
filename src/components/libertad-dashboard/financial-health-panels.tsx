import {
  analyzeConfirmedDebtLoad,
  analyzeFinancialMargin,
} from "@/lib/finance";
import { currencyFormatter, formatCurrencyAmount, percentFormatter } from "./formatting";
import { FinancialMarginAllocationChart } from "./financial-margin-allocation-chart";
import { MarginBreakdown } from "./margin-breakdown";
import { FireRow, MetricCard } from "./shared-components";

export function FinancialMarginPanel({
  analysis,
  compact = false,
}: {
  analysis: ReturnType<typeof analyzeFinancialMargin>;
  compact?: boolean;
}) {
  const state = financialMarginStateCopy(analysis.state);

  return (
    <section className="libertad-surface rounded-lg p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-stone-950">
            Margen financiero
          </h2>
        </div>
        <div
          className={`inline-flex min-h-9 items-center rounded-md border px-3 text-sm font-semibold ${state.classes}`}
        >
          Estado {state.label}
        </div>
      </div>

      <div className="libertad-card-grid mt-5 grid gap-3">
        <MetricCard
          label="Margen disponible"
          value={formatCurrencyAmount("USD", analysis.availableMonthlyMargin, 2)}
          detail={financialMarginIncomeSourceDetail(analysis.marginIncomeSource)}
          tone={analysis.availableMonthlyMarginTone}
        />
        {analysis.estimatedMonthlyIncome > 0 &&
        analysis.marginIncomeSource === "confirmed" ? (
          <MetricCard
            label="Margen con sueldo"
            value={formatCurrencyAmount("USD", analysis.estimatedAvailableMonthlyMargin, 2)}
            detail="Referencia con el sueldo de Configuración"
            tone={
              analysis.estimatedAvailableMonthlyMargin > 0
                ? "green"
                : analysis.estimatedAvailableMonthlyMargin < 0
                  ? "red"
                  : "neutral"
            }
          />
        ) : null}
        <MetricCard
          label="Presion de deuda"
          value={`${percentFormatter.format(analysis.debtPressurePercent)}%`}
          tone={analysis.debtPressurePercent >= 20 ? "red" : "neutral"}
        />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.45fr)]">
        <div className="libertad-soft-panel rounded-md p-4">
          <h3 className="font-semibold text-stone-950">Composición del margen</h3>
          <p className="mt-1 text-sm text-stone-600">
            Mes {analysis.monthKey} · Importes en USD
          </p>
          <div className="mt-2">
            <MarginBreakdown analysis={analysis} explainExpenses />
          </div>
        </div>

        <div className="rounded-md border border-stone-200 bg-white p-4">
          <p className="text-sm font-semibold text-stone-800">
            Lectura practica
          </p>
          <p className="mt-2 text-sm leading-6 text-stone-700">
            {state.body}
          </p>
          <p className="mt-3 text-sm font-semibold text-stone-950">
            {analysis.recommendation}
          </p>
        </div>
      </div>

      <FinancialMarginAllocationChart analysis={analysis} />

      {!compact ? (
        <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_1fr]">
          <div className="libertad-soft-panel rounded-md p-4">
            <p className="text-sm font-semibold text-stone-800">
              Libertad de decision
            </p>
            <div className="mt-3 grid gap-2">
              <FireRow
                label="Esenciales"
                value={currencyFormatter.format(analysis.essentialExpenses)}
                detail="Vivienda, transporte, comida, servicios, salud y deuda."
              />
              <FireRow
                label="No esenciales"
                value={currencyFormatter.format(analysis.nonEssentialExpenses)}
                detail="Lo que puede revisarse antes de tocar el plan."
              />
              <FireRow
                label="Dependencia del sueldo"
                value={financialMarginDependencyLabel(
                  analysis.paycheckDependency,
                )}
                detail="Cuanto pesa el siguiente ingreso para sostener el mes."
              />
            </div>
          </div>

          <div className="rounded-md border border-stone-200 bg-white p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-stone-800">
                  Senales
                </p>
                <ul className="mt-3 grid gap-2">
                  {analysis.signals.map((signal) => (
                    <li
                      key={signal}
                      className="grid grid-cols-[8px_minmax(0,1fr)] gap-2 text-sm leading-6 text-stone-700"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-2.5 h-2 w-2 rounded-full bg-stone-500"
                      />
                      <span>{signal}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <a
                className="inline-flex min-h-11 items-center justify-center rounded-md border border-stone-300 bg-white px-3 text-center text-sm font-semibold text-stone-800 transition-colors hover:border-stone-400 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                href="#configuracion-gastos"
              >
                Revisar gastos fijos
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
function financialMarginStateCopy(state: ReturnType<typeof analyzeFinancialMargin>["state"]) {
  const copy = {
    fragil: {
      label: "fragil",
      classes: "border-red-200 bg-red-50 text-red-950",
      metricTone: "red",
      body: "Tu margen actual es fragil: dependes demasiado del siguiente sueldo o el mes queda negativo.",
    },
    ajustado: {
      label: "ajustado",
      classes: "border-amber-200 bg-amber-50 text-amber-950",
      metricTone: "amber",
      body: "Tu margen es positivo, pero todavia hay poca holgura para errores, deuda o cambios de ingreso.",
    },
    estable: {
      label: "estable",
      classes: "border-emerald-200 bg-emerald-50 text-emerald-950",
      metricTone: "green",
      body: "Tu margen sostiene el mes y ya existe capacidad de decir no sin romper el plan.",
    },
    fuerte: {
      label: "fuerte",
      classes: "border-emerald-300 bg-emerald-100 text-emerald-950",
      metricTone: "green",
      body: "Tu margen da buena libertad mensual; el riesgo principal es agregar gastos fijos nuevos.",
    },
  } as const;

  return copy[state];
}

function financialMarginIncomeSourceDetail(
  source: ReturnType<typeof analyzeFinancialMargin>["marginIncomeSource"],
) {
  const details = {
    confirmed: "Calculado con ingresos confirmados en Notas este mes.",
    estimated: "Calculado con sueldo mensual confirmado en Config.",
    none: "Sin ingresos confirmados en Notas ni sueldo de referencia.",
  };

  return details[source];
}

function financialMarginDependencyLabel(
  dependency: ReturnType<typeof analyzeFinancialMargin>["paycheckDependency"],
) {
  const labels = {
    alta: "Alta",
    media: "Media",
    baja: "Baja",
  };

  return labels[dependency];
}

export function DebtLoadPanel({
  analysis,
}: {
  analysis: ReturnType<typeof analyzeConfirmedDebtLoad>;
}) {
  return (
    <section className="libertad-surface rounded-lg p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-stone-950">
            Carga de deuda confirmada
          </h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-stone-600">
            Solo usa deudas confirmadas. Las intenciones y analisis potenciales
            quedan fuera del dashboard.
          </p>
        </div>
        <div
          className={`inline-flex min-h-9 items-center rounded-md border px-3 text-sm font-semibold ${
            analysis.highRiskCount > 0
              ? "border-red-200 bg-red-50 text-red-950"
              : analysis.count > 0
                ? "border-amber-200 bg-amber-50 text-amber-950"
                : "border-stone-200 bg-stone-50 text-stone-700"
          }`}
        >
          {analysis.count > 0
            ? `${analysis.count} deuda(s)`
            : "Sin deuda confirmada"}
        </div>
      </div>

      {analysis.count === 0 ? (
        <div className="mt-5 rounded-md border border-dashed border-stone-300 bg-stone-50 p-4 text-sm leading-6 text-stone-700">
          Cuando confirmes una deuda real, aca vas a ver cuota mensual, costo
          anual e impacto sobre tu numero de libertad.
        </div>
      ) : (
        <>
          <div className="libertad-card-grid mt-5 grid gap-3">
            <MetricCard
              label="Presion mensual"
              value={currencyFormatter.format(analysis.monthlyMarginImpact)}
              tone={analysis.monthlyMarginImpact > 0 ? "amber" : "neutral"}
            />
            <MetricCard
              label="Costo anual"
              value={currencyFormatter.format(analysis.annualCost)}
            />
            <MetricCard
              label="Deuda total"
              value={currencyFormatter.format(analysis.principalBalance)}
              tone="red"
            />
            <MetricCard
              label="Impacto en numero de libertad"
              value={currencyFormatter.format(analysis.fireImpact)}
              tone="green"
            />
            <MetricCard
              label="Margen disponible"
              value={currencyFormatter.format(analysis.monthlyDecisionMargin)}
              tone={
                analysis.debtPressureRisk === "alto"
                  ? "red"
                  : analysis.debtPressureRisk === "medio"
                    ? "amber"
                    : "green"
              }
            />
            <MetricCard
              label="Presion sobre margen"
              value={
                analysis.debtPressureRisk === "sin_datos"
                  ? "Sin aporte base"
                  : `${percentFormatter.format(analysis.debtPressurePercent)}%`
              }
              tone={
                analysis.debtPressureRisk === "alto"
                  ? "red"
                  : analysis.debtPressureRisk === "medio"
                    ? "amber"
                    : "neutral"
              }
            />
          </div>

          {analysis.freedomWarning ? (
            <div
              aria-live="polite"
              className={`mt-5 rounded-md border px-4 py-3 text-sm leading-6 ${
                analysis.debtPressureRisk === "alto"
                  ? "border-red-200 bg-red-50 text-red-950"
                  : "border-amber-200 bg-amber-50 text-amber-950"
              }`}
            >
              {analysis.freedomWarning}
            </div>
          ) : null}

          <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_1fr]">
            <div className="libertad-soft-panel rounded-md p-4">
              <p className="text-sm font-semibold text-stone-800">
                Dependencia del sueldo
              </p>
              <p className="mt-2 text-sm leading-6 text-stone-700">
                Las cuotas confirmadas consumen{" "}
                {percentFormatter.format(analysis.salaryDependencyIncrease)}%
                del aporte mensual cargado en tus datos base. Quedan{" "}
                {currencyFormatter.format(analysis.monthlyDecisionMargin)} para
                decidir sin tocar el plan.
              </p>
              <div className="mt-3 grid gap-2">
                <FireRow
                  label="Pago minimo"
                  value={analysis.minimumPaymentCount.toString()}
                  detail="Senal de tarjeta con presion alta."
                />
                <FireRow
                  label="Riesgo alto"
                  value={analysis.highRiskCount.toString()}
                  detail="Lectura descriptiva, no recomendacion automatica."
                />
              </div>
            </div>

            <div className="rounded-md border border-stone-200 bg-white p-4">
              <p className="text-sm font-semibold text-stone-800">
                Senales de deuda
              </p>
              {analysis.signals.length > 0 ? (
                <ul className="mt-3 grid gap-2">
                  {analysis.signals.slice(0, 4).map((signal) => (
                    <li
                      key={signal}
                      className="grid grid-cols-[8px_minmax(0,1fr)] gap-2 text-sm leading-6 text-stone-700"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-2.5 h-2 w-2 rounded-full bg-stone-500"
                      />
                      <span>{signal}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm leading-6 text-stone-600">
                  No hay senales fuertes ademas del costo mensual confirmado.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

import { analyzeConfirmedDebtLoad } from "@/lib/finance";
import { currencyFormatter, percentFormatter } from "./formatting";
import { FireRow, MetricCard } from "./shared-components";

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

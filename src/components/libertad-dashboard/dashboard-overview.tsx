import { useMemo, type MouseEventHandler } from "react";
import type { FinancialMarginAnalysis } from "../../lib/finance/types";
import type { ConfirmedFinancialTransaction } from "../../lib/financial-notes/types";
import { toLocalDateKey } from "../../lib/local-date";
import { currencyFormatter, formatCurrencyAmount } from "./formatting";
import { MarginBreakdown } from "./margin-breakdown";
import { FreedomProgressSummary } from "./shared-components";

const sectionLink =
  "inline-flex min-h-11 w-fit shrink-0 items-center rounded-md px-2 text-sm font-semibold text-emerald-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";
const primaryLink =
  "inline-flex min-h-11 w-fit items-center justify-center rounded-md bg-emerald-800 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

const monthFormatter = new Intl.DateTimeFormat("es-UY", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const dateFormatter = new Intl.DateTimeFormat("es-UY", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const movementTypeLabels: Record<ConfirmedFinancialTransaction["type"], string> = {
  gasto: "Gasto",
  ingreso: "Ingreso",
  inversion: "Inversión",
  ahorro: "Ahorro",
  deuda: "Deuda",
  decision: "Decisión",
};

const marginIncomeLabels: Record<FinancialMarginAnalysis["marginIncomeSource"], string> = {
  confirmed: "Con ingresos confirmados en Notas",
  estimated: "Con el ingreso base de Configuración",
  none: "Sin ingresos registrados para este cálculo",
};

type OverviewProps = {
  showGettingStarted: boolean;
  netWorth: number | null;
  investedCapital: number | null;
  margin: FinancialMarginAnalysis;
  progress: {
    freedomNumber: number;
    freedomProgressPercent: number;
  };
  transactions: readonly ConfirmedFinancialTransaction[];
  onNavigate?: MouseEventHandler<HTMLAnchorElement>;
};

export function DashboardOverview({
  showGettingStarted,
  netWorth,
  investedCapital,
  margin,
  progress,
  transactions,
  onNavigate,
}: OverviewProps) {
  const recentMovements = useMemo(() => recentConfirmedMovements(transactions), [transactions]);
  const hasMarginData = margin.marginIncomeSource !== "none" || margin.monthlyBurnRate > 0;

  if (showGettingStarted && !hasMarginData && recentMovements.length === 0) {
    return (
      <section aria-labelledby="dashboard-start" className="libertad-surface rounded-lg p-5 sm:p-7">
        <h2 id="dashboard-start" className="text-2xl font-semibold tracking-tight">
          Prepará tu tablero
        </h2>
        <p className="mt-2 max-w-lg text-sm leading-6 text-stone-600">
          Cargá tu gasto mensual deseado y tus saldos, o empezá registrando un
          movimiento en Notas.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2 sm:gap-3">
          <a className={primaryLink} href="#configuracion-datos" onClick={onNavigate}>
            Configurar datos base
          </a>
          <a className={sectionLink} href="#notas" onClick={onNavigate}>
            Abrir Notas
          </a>
        </div>
      </section>
    );
  }

  return (
    <>
      <section aria-labelledby="dashboard-wealth" className="libertad-surface rounded-lg p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h2 id="dashboard-wealth" className="text-base font-semibold text-stone-800">
              Patrimonio actual
            </h2>
            <p className="libertad-number mt-1 break-words text-3xl font-semibold leading-tight sm:text-5xl">
              {netWorth === null ? "Sin cargar" : currencyFormatter.format(netWorth)}
            </p>
            <p className="mt-2 text-sm text-stone-600">Activos e inversiones menos deudas</p>
          </div>
          <a className={primaryLink} href="#notas" onClick={onNavigate}>
            Abrir Notas
          </a>
        </div>
        <div className="mt-5 border-t border-stone-200 pt-3 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4">
          <dl className="py-1 sm:flex sm:flex-wrap sm:items-baseline sm:gap-x-4">
            <dt className="text-sm text-stone-700">Capital de inversiones</dt>
            <dd className="libertad-number break-words text-lg font-semibold">
              {investedCapital === null ? "Sin cargar" : currencyFormatter.format(investedCapital)}
            </dd>
          </dl>
          <a className={`${sectionLink} -ml-2 sm:ml-0`} href="#configuracion-patrimonio" onClick={onNavigate}>
            Actualizar saldos
          </a>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section aria-labelledby="dashboard-margin" className="libertad-surface flex flex-col rounded-lg p-5 sm:p-6">
          <h2 id="dashboard-margin" className="text-base font-semibold">Margen mensual</h2>
          <p className="mt-1 text-sm text-stone-600 first-letter:uppercase">
            {monthFormatter.format(new Date(`${margin.monthKey}-01T00:00:00Z`))}
          </p>
          <p className={`libertad-number mt-2 break-words text-2xl font-semibold leading-tight ${margin.availableMonthlyMargin < 0 ? "text-red-800" : "text-stone-950"}`}>
            {hasMarginData
              ? formatCurrencyAmount("USD", margin.availableMonthlyMargin, 2)
              : "Sin datos del mes"}
          </p>
          {hasMarginData ? (
            <p className="mt-2 text-sm text-stone-600">{marginIncomeLabels[margin.marginIncomeSource]}</p>
          ) : null}
          {hasMarginData ? (
            <details className="mt-2 border-t border-stone-200">
              <summary className="min-h-11 cursor-pointer rounded-sm py-3 text-sm font-semibold text-stone-800 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
                Ver cálculo del margen
              </summary>
              <div className="pb-2">
                <MarginBreakdown analysis={margin} />
              </div>
            </details>
          ) : null}
          <a className={`${sectionLink} mt-auto -ml-2 pt-1`} href="#revision-mes" onClick={onNavigate}>
            Ver revisión del mes
          </a>
        </section>

        <section aria-labelledby="dashboard-progress" className="libertad-surface flex flex-col rounded-lg p-5 sm:p-6">
          <h2 id="dashboard-progress" className="mb-3 text-base font-semibold">Libertad financiera</h2>
          <FreedomProgressSummary {...progress} investedCapital={investedCapital ?? 0} />
          <a className={`${sectionLink} mt-auto -ml-2 pt-1`} href="#palancas-objetivo" onClick={onNavigate}>
            Ver plan de libertad
          </a>
        </section>
      </div>

      <section aria-labelledby="dashboard-movements" className="libertad-surface rounded-lg px-5 py-4 sm:px-7">
        <h2 id="dashboard-movements" className="text-lg font-semibold tracking-tight">
          Últimos movimientos
        </h2>
        {recentMovements.length ? (
          <ul className="mt-2 divide-y divide-stone-200 border-t border-stone-200">
            {recentMovements.map(({ date, movement }) => (
              <li key={movement.id} className="grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 py-3.5">
                <div className="min-w-0">
                  <p className="line-clamp-2 break-words text-sm font-semibold">
                    {movement.noteTitle?.trim() || movement.sourceText?.trim() || "Movimiento sin título"}
                  </p>
                  <p className="mt-0.5 break-words text-sm text-stone-600">
                    {movementTypeLabels[movement.type]}
                    {movement.category && movement.category !== movement.type
                      ? ` · ${movement.category.replaceAll("_", " ")}`
                      : ""}
                  </p>
                </div>
                <div className="max-w-36 text-right sm:max-w-none">
                  <p className="libertad-number break-words text-sm font-semibold">
                    {formatMovementAmount(movement)}
                  </p>
                  <p className="mt-0.5 text-xs text-stone-600">
                    {date ? (
                      <time dateTime={date}>{dateFormatter.format(new Date(`${date}T00:00:00Z`))}</time>
                    ) : "Sin fecha"}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 border-t border-stone-200 py-4 text-sm text-stone-600">
            Tus movimientos van a aparecer acá después de confirmarlos en Notas.
          </p>
        )}
      </section>
    </>
  );
}

function recentConfirmedMovements(transactions: readonly ConfirmedFinancialTransaction[]) {
  return transactions
    .filter((movement) => movement.intent === "real" && !movement.ignored &&
      Number.isFinite(movement.amount) && movement.amount > 0)
    .map((movement) => ({
      movement,
      date: validDateKey(movement.date) || validDateKey(movement.confirmedAt),
    }))
    .sort((a, b) => b.date.localeCompare(a.date) ||
      (b.movement.confirmedAt ?? "").localeCompare(a.movement.confirmedAt ?? ""))
    .slice(0, 5);
}

function validDateKey(rawDate: string) {
  const date = toLocalDateKey(rawDate);
  return Number.isFinite(Date.parse(date)) ? date : "";
}

function formatMovementAmount(movement: ConfirmedFinancialTransaction) {
  const sign = movement.type === "gasto" ? "−" : movement.type === "ingreso" ? "+" : "";
  return sign + formatCurrencyAmount(movement.currency || "USD", movement.amount, 2);
}

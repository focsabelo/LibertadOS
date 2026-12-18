import { useMemo, type MouseEventHandler } from "react";
import type {
  FinancialMarginAnalysis,
  WealthRoadmapAnalysis,
} from "../../lib/finance/types";
import type { WealthMilestoneDraft } from "../../lib/finance/wealth-roadmap";
import type { ConfirmedFinancialTransaction } from "../../lib/financial-notes/types";
import {
  ConfirmedMovementsList,
  RECENT_MOVEMENTS_LIMIT,
  sortConfirmedMovements,
} from "./confirmed-movements";
import { formatExactCurrencyCode } from "./formatting";
import { FreedomProgressSummary } from "./shared-components";
import { UpcomingMilestones } from "./upcoming-milestones";

const sectionLink =
  "inline-flex min-h-11 w-fit shrink-0 items-center rounded-md px-2 text-xs font-semibold text-emerald-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:text-sm";
const primaryLink =
  "inline-flex min-h-11 w-fit shrink-0 items-center justify-center rounded-md bg-emerald-800 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

const monthFormatter = new Intl.DateTimeFormat("es-UY", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const marginIncomeLabels: Record<FinancialMarginAnalysis["marginIncomeSource"], string> = {
  confirmed: "Con ingresos confirmados en Notas",
  estimated: "Con el ingreso base de Configuración",
  none: "Sin ingresos registrados para este cálculo",
};

function formatExactUsd(amount: number) {
  return formatExactCurrencyCode("USD", amount);
}

type OverviewProps = {
  showGettingStarted: boolean;
  netWorth: number | null;
  investedCapital: number | null;
  margin: FinancialMarginAnalysis;
  progress: {
    freedomNumber: number;
    freedomProgressPercent: number;
  };
  roadmap: WealthRoadmapAnalysis;
  transactions: readonly ConfirmedFinancialTransaction[];
  onNavigate?: MouseEventHandler<HTMLAnchorElement>;
  onSaveMilestone?: (
    milestoneId: string,
    draft: WealthMilestoneDraft,
  ) => Promise<void> | void;
  onRestoreMilestone?: (milestoneId: string) => Promise<void> | void;
};

export function DashboardOverview({
  showGettingStarted,
  netWorth,
  investedCapital,
  margin,
  progress,
  roadmap,
  transactions,
  onNavigate,
  onSaveMilestone,
  onRestoreMilestone,
}: OverviewProps) {
  const recentMovements = useMemo(
    () => sortConfirmedMovements(transactions).slice(0, RECENT_MOVEMENTS_LIMIT),
    [transactions],
  );
  const hasMarginData = margin.marginIncomeSource !== "none" || margin.monthlyBurnRate > 0;
  const marginTone = !hasMarginData
    ? "text-stone-950"
    : margin.availableMonthlyMargin > 0
      ? "text-emerald-800"
      : margin.availableMonthlyMargin < 0
        ? "text-red-800"
        : "text-stone-950";

  if (showGettingStarted && !hasMarginData && recentMovements.length === 0) {
    return (
      <section aria-labelledby="dashboard-start" className="libertad-surface rounded-lg p-5">
        <h2 id="dashboard-start" className="text-xl font-semibold tracking-tight">
          Prepará tu tablero
        </h2>
        <p className="mt-1.5 max-w-lg text-sm leading-6 text-stone-600">
          Cargá tu gasto mensual deseado y tus saldos, o empezá registrando un
          movimiento en Notas.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 sm:gap-3">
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
    <div className="grid gap-3">
      <section aria-labelledby="dashboard-wealth" className="libertad-surface rounded-lg px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <h2 id="dashboard-wealth" className="text-sm font-semibold text-stone-800">
                Patrimonio actual
              </h2>
              <p className="text-xs text-stone-500">Activos e inversiones menos deudas</p>
            </div>
            <p className="libertad-number mt-0.5 break-words text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
              {netWorth === null ? "Sin cargar" : formatExactUsd(netWorth)}
            </p>
          </div>
          <a className={primaryLink} href="#notas" onClick={onNavigate}>
            Abrir Notas
          </a>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 border-t border-stone-200 pt-2.5">
          <dl className="flex flex-wrap items-baseline gap-x-2">
            <dt className="text-xs text-stone-600 sm:text-sm">Capital de inversiones</dt>
            <dd className="libertad-number break-words text-sm font-semibold text-stone-950 sm:text-base">
              {investedCapital === null ? "Sin cargar" : formatExactUsd(investedCapital)}
            </dd>
          </dl>
          <a
            className={`${sectionLink} -my-2 -ml-2 sm:ml-0 sm:-mr-2`}
            href="#configuracion-patrimonio"
            onClick={onNavigate}
          >
            Actualizar saldos
          </a>
        </div>
      </section>

      <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section aria-labelledby="dashboard-margin" className="libertad-surface flex flex-col rounded-lg px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <h2 id="dashboard-margin" className="text-sm font-semibold text-stone-950">
              Disponible del mes
            </h2>
            <p className="text-xs text-stone-500 first-letter:uppercase">
              {monthFormatter.format(new Date(`${margin.monthKey}-01T00:00:00Z`))}
            </p>
          </div>
          <p className={`libertad-number mt-1 break-words text-xl font-semibold leading-tight sm:text-2xl ${marginTone}`}>
            {hasMarginData
              ? formatExactUsd(margin.availableMonthlyMargin)
              : "Sin datos del mes"}
          </p>
          <p className="mt-1 text-xs leading-4 text-stone-600">
            Lo que te queda del mes antes de invertir
            {hasMarginData ? ` · ${marginIncomeLabels[margin.marginIncomeSource]}` : ""}
          </p>
          <a
            className={`${sectionLink} mt-auto -mb-2 -ml-2 pt-1.5`}
            href="#revision-mes"
            onClick={onNavigate}
          >
            Ver revisión del mes
          </a>
        </section>

        <section aria-labelledby="dashboard-progress" className="libertad-surface flex flex-col rounded-lg px-4 py-3.5 sm:px-5 sm:py-4">
          <h2 id="dashboard-progress" className="mb-1 text-sm font-semibold text-stone-950">
            Camino a la libertad financiera
          </h2>
          <FreedomProgressSummary
            {...progress}
            compact
            formatAmount={formatExactUsd}
            investedCapital={investedCapital ?? 0}
          />
          <a
            className={`${sectionLink} mt-auto -mb-2 -ml-2 pt-1.5`}
            href="#palancas-objetivo"
            onClick={onNavigate}
          >
            Ver plan de libertad
          </a>
        </section>
      </div>

      <UpcomingMilestones
        roadmap={roadmap}
        onRestoreMilestone={onRestoreMilestone}
        onSaveMilestone={onSaveMilestone}
      />

      <section aria-labelledby="dashboard-movements" className="libertad-surface rounded-lg px-4 py-3 sm:px-5 sm:py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h2 id="dashboard-movements" className="text-sm font-semibold text-stone-950">
            Últimos movimientos
          </h2>
          {recentMovements.length > 0 ? (
            <a
              aria-label="Ver todos los movimientos"
              className={`${sectionLink} -my-2 -mr-2`}
              href="#revision-movimientos"
              onClick={onNavigate}
            >
              Ver todos
            </a>
          ) : null}
        </div>
        {recentMovements.length ? (
          <ConfirmedMovementsList className="mt-1.5" compact items={recentMovements} />
        ) : (
          <p className="mt-1.5 border-t border-stone-200 py-2.5 text-sm text-stone-600">
            Tus movimientos van a aparecer acá después de confirmarlos en Notas.
          </p>
        )}
      </section>
    </div>
  );
}

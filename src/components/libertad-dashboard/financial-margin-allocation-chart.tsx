import type { MouseEventHandler } from "react";
import type { FinancialMarginAnalysis } from "@/lib/finance";
import {
  exactCurrencyFormatter,
  fixedPercentFormatter,
} from "./formatting";
import {
  buildFinancialMarginAllocationModel,
  type FinancialMarginAllocationSegment,
} from "./financial-margin-allocation-model";

const segmentStyles = {
  fixed: { bar: "bg-stone-700", dot: "bg-stone-700" },
  variable: { bar: "bg-amber-500", dot: "bg-amber-500" },
  debt: { bar: "bg-[var(--negative)]", dot: "bg-[var(--negative)]" },
  margin: { bar: "bg-[var(--positive)]", dot: "bg-[var(--positive)]" },
} as const;

export function FinancialMarginAllocationChart({
  analysis,
  onNavigate,
}: {
  analysis: FinancialMarginAnalysis;
  onNavigate?: MouseEventHandler<HTMLAnchorElement>;
}) {
  const model = buildFinancialMarginAllocationModel(analysis);

  if (model.state === "empty") {
    return null;
  }

  const hasIncome = model.operatingIncome > 0;
  const rowGridClass = hasIncome
    ? "grid grid-cols-[minmax(0,1fr)_auto_4.5rem] items-baseline gap-x-4"
    : "grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4";

  return (
    <figure
      aria-labelledby="financial-margin-allocation-title"
      className="mt-5 border-t border-stone-200 pt-5"
    >
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3
          id="financial-margin-allocation-title"
          className="text-base font-semibold text-stone-950"
        >
          Distribución del ingreso
        </h3>
        {model.incomeSource === "estimated" ? (
          <p className="text-xs font-medium text-stone-500">
            Base: sueldo de Configuración
          </p>
        ) : null}
      </figcaption>

      <div aria-hidden="true" className="mt-3">
        <div className="relative">
          <div className="flex h-5 overflow-hidden rounded-md bg-stone-100 ring-1 ring-inset ring-stone-950/8">
            {model.segments.map((segment) => (
              <span
                key={segment.kind}
                className={`${segmentStyles[segment.kind].bar} border-r border-white/50 last:border-r-0`}
                style={{ width: `${segment.widthPercent}%` }}
              />
            ))}
          </div>

          {model.state === "deficit" ? (
            <span
              className="absolute inset-y-0 right-0 rounded-r-md border-l-2 border-red-950"
              style={{
                width: `${model.deficitWidthPercent}%`,
                backgroundImage:
                  "repeating-linear-gradient(135deg, var(--surface) 0, var(--surface) 5px, var(--life-low) 5px, var(--life-low) 10px)",
              }}
            />
          ) : null}

          {model.state === "deficit" && hasIncome ? (
            <span
              className="absolute -bottom-1 -top-1 w-0.5 -translate-x-px bg-foreground"
              style={{ left: `${model.incomeMarkerPercent}%` }}
            />
          ) : null}
        </div>

        {model.state === "deficit" ? (
          <div className="mt-1.5 flex items-center justify-between gap-3 text-xs text-stone-500">
            <span>Línea vertical: ingreso ({exactCurrencyFormatter.format(model.operatingIncome)})</span>
            <span className="libertad-number">
              Total {exactCurrencyFormatter.format(model.scaleAmount)}
            </span>
          </div>
        ) : null}
      </div>

      <ul className="mt-4 grid gap-2.5 text-sm">
        {model.segments.map((segment) => (
          <SegmentLegendRow
            key={segment.kind}
            hasIncome={hasIncome}
            rowGridClass={rowGridClass}
            segment={segment}
            onNavigate={onNavigate}
          />
        ))}
        {model.deficitAmount > 0 && hasIncome ? (
          <li className={`${rowGridClass} font-semibold text-red-800`}>
            <span className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full border border-red-700 bg-red-100"
              />
              <span className="truncate">Déficit</span>
            </span>
            <span className="libertad-number text-right">
              {exactCurrencyFormatter.format(model.deficitAmount)}
            </span>
            <span className="libertad-number text-right">
              {fixedPercentFormatter.format(
                (model.deficitAmount / model.operatingIncome) * 100,
              )}
              %
            </span>
          </li>
        ) : null}
      </ul>
    </figure>
  );
}

const segmentLinks: Partial<
  Record<FinancialMarginAllocationSegment["kind"], string>
> = {
  fixed: "#configuracion-gastos",
  variable: "#notas",
};

function SegmentLegendRow({
  segment,
  hasIncome,
  rowGridClass,
  onNavigate,
}: {
  segment: FinancialMarginAllocationSegment;
  hasIncome: boolean;
  rowGridClass: string;
  onNavigate?: MouseEventHandler<HTMLAnchorElement>;
}) {
  const href = segmentLinks[segment.kind];

  return (
    <li className={rowGridClass}>
      <span className="flex min-w-0 items-center gap-2.5 text-stone-700">
        <span
          aria-hidden="true"
          className={`size-2.5 shrink-0 rounded-full ${segmentStyles[segment.kind].dot}`}
        />
        {href ? (
          <a
            className="truncate rounded-sm underline decoration-stone-300 underline-offset-4 transition-colors hover:text-emerald-800 hover:decoration-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            href={href}
            onClick={onNavigate}
          >
            {segment.label}
          </a>
        ) : (
          <span className="truncate">{segment.label}</span>
        )}
      </span>
      <span className="libertad-number text-right font-medium text-stone-950">
        {exactCurrencyFormatter.format(segment.amount)}
      </span>
      {hasIncome ? (
        <span className="libertad-number text-right text-stone-500">
          {segment.percentOfIncome !== undefined
            ? `${fixedPercentFormatter.format(segment.percentOfIncome)}%`
            : ""}
        </span>
      ) : null}
    </li>
  );
}

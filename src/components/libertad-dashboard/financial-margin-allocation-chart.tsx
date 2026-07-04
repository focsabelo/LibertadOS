import type { FinancialMarginAnalysis } from "@/lib/finance";
import { currencyFormatter, percentFormatter } from "./formatting";
import {
  buildFinancialMarginAllocationModel,
  type FinancialMarginAllocationSegment,
} from "./financial-margin-allocation-model";

const segmentStyles = {
  fixed: { bar: "bg-stone-700", dot: "bg-stone-700" },
  variable: { bar: "bg-amber-500", dot: "bg-amber-500" },
  debt: { bar: "bg-red-700", dot: "bg-red-700" },
  margin: { bar: "bg-emerald-700", dot: "bg-emerald-700" },
} as const;

export function FinancialMarginAllocationChart({
  analysis,
}: {
  analysis: FinancialMarginAnalysis;
}) {
  const model = buildFinancialMarginAllocationModel(analysis);

  if (model.state === "empty") {
    return (
      <section className="mt-5 rounded-md border border-dashed border-stone-300 bg-stone-50 p-4">
        <p className="text-sm font-semibold text-stone-900">
          Distribucion del ingreso
        </p>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Carga sueldo, gastos o movimientos confirmados para ver la
          distribucion.
        </p>
      </section>
    );
  }

  const incomeSourceLabel =
    model.incomeSource === "confirmed"
      ? "Ingresos extra confirmados usados por el calculo"
      : model.incomeSource === "estimated"
        ? "Sueldo mensual confirmado usado por el calculo"
        : "Sin ingreso para comparar";

  return (
    <figure
      aria-labelledby="financial-margin-allocation-title"
      className="mt-5 rounded-md border border-stone-200 bg-stone-50 p-4 sm:p-5"
    >
      <figcaption className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p
            id="financial-margin-allocation-title"
            className="text-sm font-semibold text-stone-950"
          >
            Distribucion del ingreso
          </p>
          <p className="mt-1 text-sm leading-6 text-stone-600">
            {incomeSourceLabel}. Muestra cuanto absorben los compromisos del
            mes y cuanto margen queda.
          </p>
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-4 rounded-md border border-stone-200 bg-white px-3 py-2.5">
          <SummaryValue label="Ingreso" value={model.operatingIncome} />
          <SummaryValue label="Egresos" value={model.totalOutflow} />
        </div>
      </figcaption>

      <div aria-hidden="true" className="mt-5">
        <div className="relative">
          <div className="flex h-8 overflow-hidden rounded-md border border-stone-300 bg-white">
            {model.segments.map((segment) => (
              <span
                key={segment.kind}
                className={`${segmentStyles[segment.kind].bar} border-r border-white/70 last:border-r-0`}
                style={{ width: `${segment.widthPercent}%` }}
              />
            ))}
          </div>

          {model.state === "deficit" ? (
            <span
              className="absolute inset-y-0 right-0 border-l-2 border-red-950"
              style={{
                width: `${model.deficitWidthPercent}%`,
                backgroundImage:
                  "repeating-linear-gradient(135deg, rgb(127 29 29 / 0.08) 0, rgb(127 29 29 / 0.08) 5px, rgb(254 226 226 / 0.7) 5px, rgb(254 226 226 / 0.7) 10px)",
              }}
            />
          ) : null}

          {model.operatingIncome > 0 ? (
            <span
              className="absolute -bottom-1 -top-1 w-0.5 -translate-x-px bg-stone-950"
              style={{ left: `${model.incomeMarkerPercent}%` }}
            />
          ) : null}
        </div>

        <div className="mt-2 flex items-center justify-between gap-3 text-xs font-medium text-stone-500">
          <span>USD 0</span>
          <span className="libertad-number">
            Escala {currencyFormatter.format(model.scaleAmount)}
          </span>
        </div>
      </div>

      {model.state === "deficit" ? (
        <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-950">
          Los egresos superan el ingreso en{" "}
          {currencyFormatter.format(model.deficitAmount)}.
        </p>
      ) : model.state === "no_income" ? (
        <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-950">
          Hay egresos cargados, pero falta un ingreso operativo para medir su
          peso mensual.
        </p>
      ) : null}

      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {model.segments.map((segment) => (
          <SegmentLegendRow key={segment.kind} segment={segment} />
        ))}
        {model.deficitAmount > 0 ? (
          <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-red-200 bg-white px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-sm border border-red-800 bg-red-100"
              />
              <p className="text-sm font-semibold text-red-950">Deficit</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="libertad-number text-sm font-semibold text-red-950">
                {currencyFormatter.format(model.deficitAmount)}
              </p>
              <p className="text-xs text-red-800">
                {percentFormatter.format(
                  (model.deficitAmount / model.operatingIncome) * 100,
                )}
                % del ingreso
              </p>
            </div>
          </li>
        ) : null}
      </ul>
    </figure>
  );
}

function SegmentLegendRow({
  segment,
}: {
  segment: FinancialMarginAllocationSegment;
}) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-stone-200 bg-white px-3 py-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className={`size-2.5 shrink-0 rounded-sm ${segmentStyles[segment.kind].dot}`}
        />
        <p className="truncate text-sm font-semibold text-stone-900">
          {segment.label}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="libertad-number text-sm font-semibold text-stone-950">
          {currencyFormatter.format(segment.amount)}
        </p>
        {segment.percentOfIncome !== undefined ? (
          <p className="text-xs text-stone-500">
            {percentFormatter.format(segment.percentOfIncome)}% del ingreso
          </p>
        ) : null}
      </div>
    </li>
  );
}

function SummaryValue({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-xs font-medium text-stone-500">{label}</p>
      <p className="libertad-number mt-1 text-sm font-semibold text-stone-950">
        {currencyFormatter.format(value)}
      </p>
    </div>
  );
}

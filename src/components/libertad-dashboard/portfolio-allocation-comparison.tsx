import type { TargetPortfolioAnalysis } from "@/lib/finance";
import { percentFormatter } from "./formatting";
import { buildPortfolioAllocationModel } from "./portfolio-allocation-model";

const segmentTones = [
  { bar: "bg-[var(--positive)]", dot: "bg-[var(--positive)]" },
  { bar: "bg-[var(--info)]", dot: "bg-[var(--info)]" },
  { bar: "bg-[var(--warning)]", dot: "bg-[var(--warning)]" },
  { bar: "bg-stone-700", dot: "bg-stone-700" },
  { bar: "bg-rose-700", dot: "bg-rose-700" },
  { bar: "bg-cyan-700", dot: "bg-cyan-700" },
  { bar: "bg-lime-700", dot: "bg-lime-700" },
] as const;

const statusLabels = {
  sobrepeso: "Sobrepeso",
  bajo_peso: "Bajo peso",
  alineado: "Alineado",
} as const;

export function PortfolioAllocationComparison({
  analysis,
}: {
  analysis: TargetPortfolioAnalysis;
}) {
  const model = buildPortfolioAllocationModel(analysis);
  const hasUnassignedTarget =
    model.hasTargetAllocation && model.unassignedTargetPercent > 0;

  return (
    <figure
      aria-labelledby="portfolio-allocation-title"
      className="mt-5 rounded-md border border-stone-200 bg-stone-50 p-4 sm:p-5"
    >
      <figcaption>
        <p
          id="portfolio-allocation-title"
          className="text-sm font-semibold text-stone-950"
        >
          Actual vs objetivo
        </p>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-stone-600">
          Compara la distribucion del capital cargado con la asignacion que
          definiste. Las filas de abajo siguen siendo la fuente editable.
        </p>
      </figcaption>

      <div aria-hidden="true" className="mt-5 grid gap-4">
        <AllocationBar
          emptyLabel="Sin capital cargado"
          hasAllocation={model.hasCurrentAllocation}
          label="Actual"
          segments={model.segments.map((segment, index) => ({
            key: segment.assetClass,
            tone: segmentTones[index % segmentTones.length].bar,
            width: segment.currentWidthPercent,
          }))}
        />
        <AllocationBar
          emptyLabel="Sin objetivos configurados"
          hasAllocation={model.hasTargetAllocation}
          label="Objetivo"
          segments={[
            ...model.segments.map((segment, index) => ({
              key: segment.assetClass,
              tone: segmentTones[index % segmentTones.length].bar,
              width: segment.targetWidthPercent,
            })),
            ...(hasUnassignedTarget
              ? [
                  {
                    key: "unassigned",
                    tone: "bg-stone-200",
                    width: model.unassignedTargetWidthPercent,
                  },
                ]
              : []),
          ]}
        />
      </div>

      {model.excessTargetPercent > 0 ? (
        <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-950">
          Exceso +{percentFormatter.format(model.excessTargetPercent)}%. La
          barra objetivo se escala para mostrar la proporcion configurada.
        </p>
      ) : null}

      <ul className="mt-5 grid gap-2 lg:grid-cols-2">
        {model.segments.map((segment, index) => (
          <li
            key={segment.assetClass}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-stone-200 bg-white px-3 py-2.5"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden="true"
                className={`size-2.5 shrink-0 rounded-sm ${segmentTones[index % segmentTones.length].dot}`}
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-stone-900">
                  {segment.label}
                </p>
                <p className="mt-0.5 text-xs text-stone-500">
                  {statusLabels[segment.status]}
                </p>
              </div>
            </div>
            <p className="libertad-number shrink-0 text-right text-xs font-semibold text-stone-700">
              {percentFormatter.format(segment.currentPercent)}% /{" "}
              {percentFormatter.format(segment.targetPercent)}%
            </p>
          </li>
        ))}
        {hasUnassignedTarget ? (
          <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-dashed border-stone-300 bg-white px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-sm bg-stone-200"
              />
              <p className="text-sm font-semibold text-stone-700">
                Sin asignar
              </p>
            </div>
            <p className="libertad-number text-xs font-semibold text-stone-600">
              {percentFormatter.format(model.unassignedTargetPercent)}%
            </p>
          </li>
        ) : null}
      </ul>

      <p className="mt-3 text-xs leading-5 text-stone-500">
        En cada fila: porcentaje actual / porcentaje objetivo.
      </p>
    </figure>
  );
}

function AllocationBar({
  emptyLabel,
  hasAllocation,
  label,
  segments,
}: {
  emptyLabel: string;
  hasAllocation: boolean;
  label: string;
  segments: Array<{ key: string; tone: string; width: number }>;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-stone-700">{label}</span>
        {!hasAllocation ? (
          <span className="text-xs font-medium text-stone-500">
            {emptyLabel}
          </span>
        ) : null}
      </div>
      <div className="flex h-7 overflow-hidden rounded-md border border-stone-300 bg-white">
        {hasAllocation
          ? segments.map((segment) =>
              segment.width > 0 ? (
                <span
                  key={segment.key}
                  className={`${segment.tone} border-r border-stone-200/90 last:border-r-0`}
                  style={{ width: `${segment.width}%` }}
                />
              ) : null,
            )
          : null}
      </div>
    </div>
  );
}

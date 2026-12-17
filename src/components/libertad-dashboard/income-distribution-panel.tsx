import {
  analyzeIncomeDistribution,
  incomeDistributionSegmentColor,
  MAX_INCOME_DISTRIBUTION_LABEL_LENGTH,
  type IncomeDistributionBucket,
} from "@/lib/income-distribution";
import { inputClass } from "./form-styles";
import {
  exactCurrencyFormatter,
  fixedPercentFormatter,
  percentFormatter,
} from "./formatting";

const compactInputShellClass =
  "libertad-field flex h-11 min-w-0 w-full items-center rounded-md bg-white px-3";
const textInputClass =
  "h-full min-w-0 flex-1 bg-transparent text-sm font-medium text-stone-950 outline-none placeholder:text-stone-400";

type Props = {
  buckets: readonly IncomeDistributionBucket[];
  monthlyIncome: number;
  incomeSource: "confirmed" | "estimated" | "none";
  actualInvestment: number;
  onAdd: () => void;
  onApplyExample: () => void;
  onChange: (
    id: string,
    key: "label" | "percent" | "isInvestment",
    value: string | boolean,
  ) => void;
  onRemove: (id: string) => void;
};

export function IncomeDistributionPanel({
  buckets,
  monthlyIncome,
  incomeSource,
  actualInvestment,
  onAdd,
  onApplyExample,
  onChange,
  onRemove,
}: Props) {
  const analysis = analyzeIncomeDistribution({
    buckets,
    monthlyIncome,
    actualInvestment,
  });
  const totalBadgeClass = !analysis.hasBuckets
    ? "border-stone-200 bg-stone-50 text-stone-700"
    : analysis.isBalanced
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : "border-amber-200 bg-amber-50 text-amber-950";
  const barScale = Math.max(100, analysis.totalPercent);
  const incomeBaseLabel =
    analysis.baseIncome > 0
      ? `Referencia sobre ${exactCurrencyFormatter.format(analysis.baseIncome)} (${
          incomeSource === "confirmed"
            ? "ingresos confirmados en Notas este mes"
            : "sueldo base de Configuración"
        }).`
      : "Cargá un ingreso en Notas o un sueldo base en Configuración para ver los importes en USD.";

  return (
    <section className="libertad-surface rounded-lg p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <h2 className="text-xl font-semibold tracking-tight text-stone-950">
            Distribución del ingreso
          </h2>
          <p className="mt-1 text-sm leading-6 text-stone-600">
            Definí cómo repartís tus ingresos mensuales por porcentaje. Es una
            guía de referencia: no crea gastos ni inversiones ni modifica tu
            patrimonio.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`libertad-number inline-flex min-h-10 items-center rounded-md border px-3 text-sm font-semibold ${totalBadgeClass}`}
          >
            {analysis.hasBuckets
              ? `Total ${percentFormatter.format(analysis.totalPercent)}%`
              : "Sin definir"}
          </span>
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-stone-300 bg-white px-3.5 text-sm font-semibold text-stone-800 transition-colors hover:border-stone-400 hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            type="button"
            onClick={onAdd}
          >
            Agregar destino
          </button>
        </div>
      </div>

      {analysis.hasBuckets ? (
        <>
          <div className="mt-4">
            <div
              aria-hidden="true"
              className="flex h-3 overflow-hidden rounded-full bg-stone-200"
            >
              {analysis.buckets.map((bucket, index) =>
                bucket.percent > 0 ? (
                  <span
                    key={bucket.id}
                    className={`${incomeDistributionSegmentColor(bucket.isInvestment, index)} border-r border-white/60 last:border-r-0`}
                    style={{ width: `${(bucket.percent / barScale) * 100}%` }}
                  />
                ) : null,
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-stone-600">
              <p>{incomeBaseLabel}</p>
              {!analysis.isBalanced ? (
                <p className="font-semibold text-amber-900">
                  {analysis.remainingPercent > 0
                    ? `Falta asignar ${percentFormatter.format(analysis.remainingPercent)}% para llegar a 100%.`
                    : `Excede 100% por ${percentFormatter.format(Math.abs(analysis.remainingPercent))}%.`}
                </p>
              ) : null}
            </div>
          </div>

          <ul className="mt-4 divide-y divide-stone-200 border-y border-stone-200">
            {analysis.buckets.map((bucket, index) => (
              <li
                key={bucket.id}
                className="grid gap-3 py-3 lg:grid-cols-[minmax(0,1.4fr)_130px_140px_auto_auto] lg:items-end"
              >
                <label className="grid min-w-0 gap-1.5">
                  <span className="flex items-center gap-2 text-xs font-semibold text-stone-600">
                    <span
                      aria-hidden="true"
                      className={`size-2 shrink-0 rounded-full ${incomeDistributionSegmentColor(bucket.isInvestment, index)}`}
                    />
                    Destino
                  </span>
                  <div className={compactInputShellClass}>
                    <input
                      autoComplete="off"
                      className={textInputClass}
                      maxLength={MAX_INCOME_DISTRIBUTION_LABEL_LENGTH}
                      name={`income-dist-label-${bucket.id}`}
                      placeholder="Ej: Inversiones, Aportes mamá, Disfrute"
                      type="text"
                      value={bucket.label}
                      onChange={(event) =>
                        onChange(bucket.id, "label", event.target.value)
                      }
                    />
                  </div>
                </label>

                <label className="grid min-w-0 gap-1.5">
                  <span className="text-xs font-semibold text-stone-600">
                    Porcentaje
                  </span>
                  <div className={compactInputShellClass}>
                    <input
                      autoComplete="off"
                      className={inputClass}
                      inputMode="decimal"
                      max="100"
                      min="0"
                      name={`income-dist-percent-${bucket.id}`}
                      placeholder="0"
                      step="0.5"
                      type="number"
                      value={bucket.percent === 0 ? "" : bucket.percent}
                      onChange={(event) =>
                        onChange(bucket.id, "percent", event.target.value)
                      }
                    />
                    <span className="ml-1.5 text-sm font-semibold text-stone-500">
                      %
                    </span>
                  </div>
                </label>

                <div className="grid min-w-0 gap-1.5">
                  <span className="text-xs font-semibold text-stone-600">
                    Equivalente
                  </span>
                  <p className="libertad-number flex h-11 items-center text-sm font-semibold text-stone-950">
                    {analysis.baseIncome > 0
                      ? exactCurrencyFormatter.format(bucket.targetAmount)
                      : "—"}
                  </p>
                </div>

                <label className="flex min-h-11 items-center gap-2 rounded-md border border-stone-200 bg-stone-50 px-3 text-sm font-medium text-stone-800">
                  <input
                    checked={bucket.isInvestment}
                    className="size-4 accent-emerald-700"
                    type="checkbox"
                    onChange={(event) =>
                      onChange(bucket.id, "isInvestment", event.target.checked)
                    }
                  />
                  Es inversión
                </label>

                <button
                  aria-label={`Quitar ${bucket.displayLabel}`}
                  className="inline-flex min-h-11 items-center justify-center rounded-md border border-red-200 bg-white px-3 text-sm font-semibold text-red-900 transition-colors hover:border-red-300 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                  type="button"
                  onClick={() => onRemove(bucket.id)}
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>

          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-xs text-stone-600">
            <p>Guardado automático. Si marcás un destino como inversión, Revisión → Mes lo compara con lo invertido en el mes.</p>
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              {analysis.investmentComparison ? (
                <p className="libertad-number text-stone-700">
                  Invertido este mes:{" "}
                  <span className="font-semibold text-stone-950">
                    {exactCurrencyFormatter.format(analysis.investmentComparison.actualAmount)}
                  </span>{" "}
                  / objetivo{" "}
                  {exactCurrencyFormatter.format(analysis.investmentComparison.targetAmount)}
                </p>
              ) : null}
              {analysis.baseIncome > 0 ? (
                <p className="libertad-number font-semibold text-stone-900">
                  Asignado: {exactCurrencyFormatter.format(analysis.allocatedAmount)} (
                  {fixedPercentFormatter.format(analysis.totalPercent)}%)
                </p>
              ) : null}
            </div>
          </div>
        </>
      ) : (
        <div className="mt-5 rounded-md border border-dashed border-stone-300 bg-stone-50 p-5">
          <p className="text-sm font-semibold text-stone-900">
            Todavía no definiste tu reparto de ingresos
          </p>
          <p className="mt-1 max-w-xl text-sm leading-6 text-stone-600">
            Podés armar tus propios porcentajes (por ejemplo 50% inversiones,
            30% gastos base, 10% aportes familia y 10% disfrute) para ver el
            monto de referencia al revisar cada mes.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-md bg-emerald-800 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              type="button"
              onClick={onAdd}
            >
              Agregar destino
            </button>
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-stone-300 bg-white px-3.5 text-sm font-semibold text-stone-800 transition-colors hover:border-stone-400 hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              type="button"
              onClick={onApplyExample}
            >
              Usar ejemplo 50 / 30 / 10 / 10
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

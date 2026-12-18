"use client";

import { useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

import { currencyFormatter, percentFormatter } from "./formatting";
import { inputClass, inputShellClass } from "./form-styles";
import { MetricCard } from "./shared-components";
import { StockPortfolioDonut } from "./stock-portfolio-donut";
import {
  analyzeStockPortfolio,
  normalizeStockPosition,
  validateStockPosition,
  type StockPosition,
  type StockPositionValidationErrors,
} from "@/lib/stock-portfolio";
import {
  deleteStockPosition,
  loadStockPositions,
  saveStockPosition,
} from "@/lib/stock-portfolio-persistence";

const regionLabels = {
  estados_unidos: "Estados Unidos",
  europa: "Europa",
  emergentes: "Mercados emergentes",
  otros: "Otros",
} as const;

const regionBarClasses = {
  estados_unidos: "bg-emerald-800",
  europa: "bg-emerald-600",
  emergentes: "bg-emerald-400",
  otros: "bg-stone-400",
} as const;

const stockPriceFormatter = new Intl.NumberFormat("es-UY", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const stockQuantityFormatter = new Intl.NumberFormat("es-UY", {
  maximumFractionDigits: 4,
});

const emptyPosition: StockPosition = {
  id: "",
  ticker: "",
  name: "",
  assetType: "etf",
  region: "estados_unidos",
  quantity: 0,
  averagePrice: 0,
  currentPrice: 0,
  currency: "USD",
};

export function StockPortfolioPanel({
  supabase,
  userId,
}: {
  supabase: SupabaseClient;
  userId: string;
}) {
  const [positions, setPositions] = useState<StockPosition[]>([]);
  const [draft, setDraft] = useState<StockPosition>(emptyPosition);
  const [errors, setErrors] = useState<StockPositionValidationErrors>({});
  const [editorOpen, setEditorOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [pendingDeleteId, setPendingDeleteId] = useState("");
  const analysis = useMemo(
    () => analyzeStockPortfolio(positions),
    [positions],
  );
  const sortedPositions = useMemo(
    () =>
      [...analysis.positions].sort(
        (left, right) => right.currentValue - left.currentValue,
      ),
    [analysis.positions],
  );

  useEffect(() => {
    let active = true;

    queueMicrotask(() => {
      if (!active) {
        return;
      }

      setLoading(true);
      setErrorMessage("");
      loadStockPositions(supabase, userId)
        .then((loadedPositions) => {
          if (active) {
            setPositions(loadedPositions);
          }
        })
        .catch((error: Error) => {
          if (active) {
            setErrorMessage(error.message);
          }
        })
        .finally(() => {
          if (active) {
            setLoading(false);
          }
        });
    });

    return () => {
      active = false;
    };
  }, [supabase, userId]);

  function openNewPosition() {
    setDraft({
      ...emptyPosition,
      id: crypto.randomUUID(),
    });
    setErrors({});
    setErrorMessage("");
    setStatus("idle");
    setEditorOpen(true);
  }

  function openExistingPosition(position: StockPosition) {
    setDraft(position);
    setErrors({});
    setErrorMessage("");
    setStatus("idle");
    setEditorOpen(true);
  }

  function closeEditor() {
    setEditorOpen(false);
    setDraft(emptyPosition);
    setErrors({});
    setErrorMessage("");
    setStatus("idle");
  }

  async function submitPosition() {
    const normalized = normalizeStockPosition(draft);
    const validationErrors = validateStockPosition(normalized);
    const duplicateTicker = positions.some(
      (position) =>
        position.id !== normalized.id &&
        position.ticker === normalized.ticker,
    );

    if (duplicateTicker) {
      validationErrors.ticker = "Ya existe una posición con este ticker.";
    }

    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setStatus("saving");
    setErrorMessage("");

    try {
      const savedPosition = await saveStockPosition(
        supabase,
        userId,
        normalized,
      );

      setPositions((current) => {
        const next = current.filter(
          (position) => position.id !== savedPosition.id,
        );

        return [...next, savedPosition];
      });
      setStatus("saved");
      setEditorOpen(false);
      setDraft(emptyPosition);
    } catch (error) {
      setStatus("error");
      setErrorMessage((error as Error).message);
    }
  }

  async function confirmDelete(positionId: string) {
    setStatus("saving");
    setErrorMessage("");

    try {
      await deleteStockPosition(supabase, userId, positionId);
      setPositions((current) =>
        current.filter((position) => position.id !== positionId),
      );
      setPendingDeleteId("");
      setStatus("saved");
    } catch (error) {
      setStatus("error");
      setErrorMessage((error as Error).message);
    }
  }

  const gainTone =
    analysis.totalGain > 0
      ? "green"
      : analysis.totalGain < 0
        ? "red"
        : "neutral";
  const gainPrefix = analysis.totalGain > 0 ? "+" : "";
  const returnPrefix = analysis.returnPercent > 0 ? "+" : "";

  return (
    <section className="grid gap-5">
      <section className="libertad-surface rounded-lg p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-emerald-800">
              Cartera de bolsa
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-950">
              Tus ETFs y acciones, en una sola lectura
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
              Carga cada posición manualmente y actualiza su precio cuando
              revises la cartera. Los cálculos usan costo promedio y valor
              actual en USD.
            </p>
          </div>
          <button
            aria-expanded={editorOpen}
            className="min-h-11 shrink-0 rounded-md bg-stone-950 px-4 text-sm font-semibold text-white transition-colors hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 active:translate-y-px"
            type="button"
            onClick={openNewPosition}
          >
            Agregar posición
          </button>
        </div>

        <div className="libertad-card-grid mt-5 grid gap-3">
          <MetricCard
            label="Valor actual"
            value={currencyFormatter.format(analysis.currentValue)}
            detail={`${analysis.positions.length} ${
              analysis.positions.length === 1 ? "posición" : "posiciones"
            }`}
          />
          <MetricCard
            label="Capital aportado"
            value={currencyFormatter.format(analysis.investedCost)}
            detail="Costo promedio acumulado"
          />
          <MetricCard
            label="Ganancia / pérdida"
            value={`${gainPrefix}${currencyFormatter.format(analysis.totalGain)}`}
            detail="Resultado no realizado"
            tone={gainTone}
          />
          <MetricCard
            label="Rendimiento total"
            value={`${returnPrefix}${percentFormatter.format(
              analysis.returnPercent,
            )}%`}
            detail="Sobre el costo aportado"
            tone={gainTone}
          />
        </div>

        <p className="mt-4 rounded-md border border-stone-200 bg-stone-50 px-4 py-3 text-xs leading-5 text-stone-600">
          Esta vista analiza la cartera de bolsa. No modifica automáticamente
          tu patrimonio ni el número de libertad, para evitar contabilizar dos
          veces una misma inversión.
        </p>
      </section>

      {editorOpen ? (
        <section className="libertad-surface rounded-lg p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-xl font-semibold text-stone-950">
                {positions.some((position) => position.id === draft.id)
                  ? "Editar posición"
                  : "Nueva posición"}
              </h3>
              <p className="mt-1 text-sm leading-6 text-stone-600">
                Guarda el total agregado que ves hoy en tu broker.
              </p>
            </div>
            <span className="rounded-sm bg-stone-100 px-2 py-1 text-xs font-semibold text-stone-600">
              USD
            </span>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <label className="grid gap-2">
              <span className="text-sm font-semibold text-stone-700">
                Ticker
              </span>
              <input
                autoComplete="off"
                className="libertad-field h-11 rounded-md px-3 text-sm font-semibold uppercase text-stone-950"
                placeholder="Ej. VWCE"
                value={draft.ticker}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    ticker: event.target.value.toUpperCase(),
                  }))
                }
              />
              {errors.ticker ? (
                <span className="text-xs font-medium text-red-700" role="alert">
                  {errors.ticker}
                </span>
              ) : null}
            </label>

            <label className="grid gap-2">
              <span className="text-sm font-semibold text-stone-700">
                Nombre
              </span>
              <input
                autoComplete="off"
                className="libertad-field h-11 rounded-md px-3 text-sm font-semibold text-stone-950"
                placeholder="Ej. Vanguard FTSE All-World"
                value={draft.name}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
              />
              {errors.name ? (
                <span className="text-xs font-medium text-red-700" role="alert">
                  {errors.name}
                </span>
              ) : null}
            </label>

            <label className="grid gap-2">
              <span className="text-sm font-semibold text-stone-700">
                Tipo
              </span>
              <select
                className="libertad-field h-11 rounded-md px-3 text-sm font-semibold text-stone-950"
                value={draft.assetType}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    assetType:
                      event.target.value === "accion" ? "accion" : "etf",
                  }))
                }
              >
                <option value="etf">ETF</option>
                <option value="accion">Acción</option>
              </select>
            </label>

            <label className="grid gap-2">
              <span className="text-sm font-semibold text-stone-700">
                Región principal
              </span>
              <select
                className="libertad-field h-11 rounded-md px-3 text-sm font-semibold text-stone-950"
                value={draft.region}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    region: event.target.value as StockPosition["region"],
                  }))
                }
              >
                {Object.entries(regionLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-2">
              <span className="text-sm font-semibold text-stone-700">
                Cantidad
              </span>
              <div className={inputShellClass}>
                <input
                  className={inputClass}
                  inputMode="decimal"
                  min="0"
                  step="0.0001"
                  type="number"
                  value={draft.quantity}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      quantity: Number(event.target.value),
                    }))
                  }
                />
                <span className="ml-2 text-xs font-semibold text-stone-500">
                  unidades
                </span>
              </div>
              {errors.quantity ? (
                <span className="text-xs font-medium text-red-700" role="alert">
                  {errors.quantity}
                </span>
              ) : null}
            </label>

            <label className="grid gap-2">
              <span className="text-sm font-semibold text-stone-700">
                Precio promedio
              </span>
              <div className={inputShellClass}>
                <span className="mr-2 text-xs font-semibold text-stone-500">
                  USD
                </span>
                <input
                  className={inputClass}
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  type="number"
                  value={draft.averagePrice}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      averagePrice: Number(event.target.value),
                    }))
                  }
                />
              </div>
              {errors.averagePrice ? (
                <span className="text-xs font-medium text-red-700" role="alert">
                  {errors.averagePrice}
                </span>
              ) : null}
            </label>

            <label className="grid gap-2 md:col-span-2">
              <span className="text-sm font-semibold text-stone-700">
                Precio actual
              </span>
              <div className={inputShellClass}>
                <span className="mr-2 text-xs font-semibold text-stone-500">
                  USD
                </span>
                <input
                  className={inputClass}
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  type="number"
                  value={draft.currentPrice}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      currentPrice: Number(event.target.value),
                    }))
                  }
                />
              </div>
              {errors.currentPrice ? (
                <span className="text-xs font-medium text-red-700" role="alert">
                  {errors.currentPrice}
                </span>
              ) : null}
            </label>
          </div>

          {errorMessage ? (
            <p
              className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
              role="alert"
            >
              {errorMessage}
            </p>
          ) : null}

          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button
              className="min-h-10 rounded-md px-4 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-700"
              type="button"
              onClick={closeEditor}
            >
              Cancelar
            </button>
            <button
              className="min-h-10 rounded-md bg-stone-950 px-4 text-sm font-semibold text-white transition-colors hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 active:translate-y-px disabled:opacity-60"
              disabled={status === "saving"}
              type="button"
              onClick={submitPosition}
            >
              {status === "saving" ? "Guardando..." : "Guardar posición"}
            </button>
          </div>
        </section>
      ) : null}

      {loading ? (
        <section
          aria-live="polite"
          className="libertad-surface rounded-lg p-6 text-sm text-stone-600"
          role="status"
        >
          Cargando posiciones...
        </section>
      ) : errorMessage && positions.length === 0 && !editorOpen ? (
        <section
          className="libertad-surface rounded-lg border-red-200 p-5 sm:p-6"
          role="alert"
        >
          <h3 className="text-lg font-semibold text-red-950">
            No pudimos cargar la cartera de bolsa
          </h3>
          <p className="mt-2 text-sm leading-6 text-red-800">{errorMessage}</p>
        </section>
      ) : positions.length === 0 ? (
        <section className="libertad-surface rounded-lg p-6 sm:p-8">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-emerald-800">
              Primera posición
            </p>
            <h3 className="mt-1 text-xl font-semibold text-stone-950">
              Empezá por el ETF más importante de tu cartera
            </h3>
            <p className="mt-2 text-sm leading-6 text-stone-600">
              Con ticker, cantidad, costo promedio y precio actual ya podés ver
              el rendimiento y el peso real de cada posición.
            </p>
            <button
              className="mt-5 min-h-11 rounded-md bg-stone-950 px-4 text-sm font-semibold text-white transition-colors hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 active:translate-y-px"
              type="button"
              onClick={openNewPosition}
            >
              Cargar primera posición
            </button>
          </div>
        </section>
      ) : (
        <>
          <section className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)]">
            <StockPortfolioDonut positions={analysis.positions} />
            <aside className="libertad-surface rounded-lg p-5 sm:p-6">
              <h3 className="text-lg font-semibold text-stone-950">
                Distribución regional
              </h3>
              <p className="mt-1 text-sm leading-6 text-stone-600">
                Una lectura rápida de tu diversificación.
              </p>
              <div className="mt-5 grid gap-4">
                {analysis.regionAllocation.map((allocation) => (
                  <div key={allocation.region}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={`h-2.5 w-2.5 rounded-sm ${
                            regionBarClasses[allocation.region]
                          }`}
                        />
                        <p className="truncate text-sm font-medium text-stone-700">
                          {regionLabels[allocation.region]}
                        </p>
                      </div>
                      <p className="libertad-number shrink-0 text-sm font-semibold text-stone-950">
                        {percentFormatter.format(allocation.percent)}%
                      </p>
                    </div>
                    <p className="libertad-number mt-1 pl-[18px] text-xs text-stone-500">
                      {currencyFormatter.format(allocation.currentValue)}
                    </p>
                  </div>
                ))}
              </div>
            </aside>
          </section>

          <section className="libertad-surface rounded-lg p-5 sm:p-6">
            <h3 className="text-lg font-semibold text-stone-950">
              Peso por posición
            </h3>
            <p className="mt-1 text-sm leading-6 text-stone-600">
              Detalle preciso calculado sobre el valor actual.
            </p>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {sortedPositions.map((position) => (
                <div key={position.id}>
                  <div className="flex items-end justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-stone-950">
                        {position.ticker}
                        <span className="ml-2 font-normal text-stone-500">
                          {position.name}
                        </span>
                      </p>
                    </div>
                    <p className="libertad-number shrink-0 text-sm font-semibold text-stone-950">
                      {percentFormatter.format(position.allocationPercent)}%
                    </p>
                  </div>
                  <div className="libertad-meter mt-2 h-2">
                    <div
                      className="h-full rounded-full bg-[var(--positive)]"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(0, position.allocationPercent),
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="libertad-surface overflow-hidden rounded-lg">
            <div className="flex flex-col gap-2 border-b border-stone-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                <h3 className="text-lg font-semibold text-stone-950">
                  Posiciones
                </h3>
                <p className="mt-1 text-sm text-stone-600">
                  Precios manuales · moneda base USD
                </p>
              </div>
              {status === "saved" ? (
                <p className="text-xs font-semibold text-emerald-800">
                  Cambios guardados
                </p>
              ) : null}
            </div>

            {errorMessage ? (
              <p
                className="m-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
                role="alert"
              >
                {errorMessage}
              </p>
            ) : null}

            <div className="libertad-scroll overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-500">
                    <th className="px-5 py-3 sm:px-6">Activo</th>
                    <th className="px-4 py-3 text-right">Cantidad</th>
                    <th className="px-4 py-3 text-right">Precio promedio</th>
                    <th className="px-4 py-3 text-right">Precio actual</th>
                    <th className="px-4 py-3 text-right">Valor</th>
                    <th className="px-4 py-3 text-right">Resultado</th>
                    <th className="px-5 py-3 text-right sm:px-6">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedPositions.map((position) => {
                    const positive = position.gain >= 0;

                    return (
                      <tr
                        className="border-b border-stone-100 last:border-0"
                        key={position.id}
                      >
                        <td className="px-5 py-4 sm:px-6">
                          <p className="text-sm font-semibold text-stone-950">
                            {position.ticker}
                          </p>
                          <p className="mt-0.5 max-w-[220px] truncate text-xs text-stone-500">
                            {position.name} ·{" "}
                            {position.assetType === "etf" ? "ETF" : "Acción"}
                          </p>
                        </td>
                        <td className="libertad-number px-4 py-4 text-right text-sm text-stone-700">
                          {stockQuantityFormatter.format(position.quantity)}
                        </td>
                        <td className="libertad-number px-4 py-4 text-right text-sm text-stone-700">
                          {stockPriceFormatter.format(position.averagePrice)}
                        </td>
                        <td className="libertad-number px-4 py-4 text-right text-sm font-semibold text-stone-950">
                          {stockPriceFormatter.format(position.currentPrice)}
                        </td>
                        <td className="libertad-number px-4 py-4 text-right text-sm font-semibold text-stone-950">
                          {currencyFormatter.format(position.currentValue)}
                        </td>
                        <td
                          className={`libertad-number px-4 py-4 text-right text-sm font-semibold ${
                            positive ? "text-emerald-800" : "text-red-700"
                          }`}
                        >
                          {positive ? "+" : ""}
                          {percentFormatter.format(position.returnPercent)}%
                          <span className="mt-0.5 block text-xs font-medium opacity-70">
                            {positive ? "+" : ""}
                            {currencyFormatter.format(position.gain)}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right sm:px-6">
                          {pendingDeleteId === position.id ? (
                            <div className="flex justify-end gap-2">
                              <button
                                className="min-h-9 rounded-md px-2.5 text-xs font-semibold text-stone-600 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-700"
                                type="button"
                                onClick={() => setPendingDeleteId("")}
                              >
                                Cancelar
                              </button>
                              <button
                                className="min-h-9 rounded-md bg-red-700 px-2.5 text-xs font-semibold text-white hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:opacity-60"
                                disabled={status === "saving"}
                                type="button"
                                onClick={() => confirmDelete(position.id)}
                              >
                                Eliminar
                              </button>
                            </div>
                          ) : (
                            <div className="flex justify-end gap-2">
                              <button
                                className="min-h-9 rounded-md px-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-700"
                                type="button"
                                onClick={() => openExistingPosition(position)}
                              >
                                Editar
                              </button>
                              <button
                                className="min-h-9 rounded-md px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                                type="button"
                                onClick={() => setPendingDeleteId(position.id)}
                              >
                                Eliminar
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </section>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  annualGoalProgressPercent,
  normalizeAnnualGoalProgress,
  type AnnualGoal,
  type AnnualGoalStatus,
} from "@/lib/annual-goals";
import {
  loadOrInitializeAnnualGoals,
  saveAnnualGoal,
} from "@/lib/annual-goals-persistence";
import {
  loadLifeGoals,
  saveLifeGoal,
} from "@/lib/life-wheel-persistence";
import {
  lifeAreaLabel,
  lifeFamilyLabel,
  type LifeGoal,
  type LifeGoalStatus,
} from "@/lib/life-wheel";

type AnnualGoalsPanelProps = {
  supabase: SupabaseClient;
  userId: string;
};

type PanelGoal =
  | { kind: "annual"; goal: AnnualGoal }
  | { kind: "life"; goal: LifeGoal };

function yearOfDate(value?: string) {
  if (!value) return undefined;
  const year = Number(value.slice(0, 4));
  return Number.isFinite(year) ? year : undefined;
}

export function AnnualGoalsPanel({
  supabase,
  userId,
}: AnnualGoalsPanelProps) {
  const [goals, setGoals] = useState<AnnualGoal[]>([]);
  const [lifeGoals, setLifeGoals] = useState<LifeGoal[]>([]);
  const [progressDrafts, setProgressDrafts] = useState<Record<string, string>>(
    {},
  );
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [failedGoal, setFailedGoal] = useState<AnnualGoal | null>(null);

  const loadGoals = useCallback(async () => {
    setLoading(true);
    setError("");
    setFailedGoal(null);

    try {
      const [loaded, loadedLife] = await Promise.all([
        loadOrInitializeAnnualGoals(supabase, userId, 2026),
        loadLifeGoals(supabase, userId),
      ]);
      setGoals(loaded);
      setLifeGoals(loadedLife);
      setProgressDrafts(
        Object.fromEntries(
          loaded.map((goal) => [
            goal.id,
            goal.progressCurrent === undefined
              ? ""
              : String(goal.progressCurrent),
          ]),
        ),
      );
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [supabase, userId]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadGoals();
    });
    return () => {
      active = false;
    };
  }, [loadGoals]);

  async function persistGoal(nextGoal: AnnualGoal) {
    setGoals((current) =>
      current.map((goal) => (goal.id === nextGoal.id ? nextGoal : goal)),
    );
    setSavingId(nextGoal.id);
    setError("");
    setFailedGoal(nextGoal);

    try {
      const saved = await saveAnnualGoal(supabase, userId, nextGoal);
      setGoals((current) =>
        current.map((goal) => (goal.id === saved.id ? saved : goal)),
      );
      setProgressDrafts((current) => ({
        ...current,
        [saved.id]:
          saved.progressCurrent === undefined
            ? ""
            : String(saved.progressCurrent),
      }));
      setFailedGoal(null);
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSavingId("");
    }
  }

  function updateStatus(goal: AnnualGoal, status: AnnualGoalStatus) {
    void persistGoal({ ...goal, status });
  }

  function commitProgress(goal: AnnualGoal) {
    if (!goal.progressTarget) return;
    const rawValue = Number(progressDrafts[goal.id] ?? 0);
    const progressCurrent = normalizeAnnualGoalProgress(
      rawValue,
      goal.progressTarget,
    );
    setProgressDrafts((current) => ({
      ...current,
      [goal.id]: String(progressCurrent),
    }));
    void persistGoal({ ...goal, progressCurrent });
  }

  async function persistLifeGoal(nextGoal: LifeGoal) {
    setSavingId(nextGoal.id);
    setError("");
    try {
      const saved = await saveLifeGoal(supabase, userId, nextGoal);
      setLifeGoals((current) =>
        current.map((item) => (item.id === saved.id ? saved : item)),
      );
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSavingId("");
    }
  }

  function toggleLifeStatus(goal: LifeGoal) {
    const nextStatus: LifeGoalStatus =
      goal.status === "completed" ? "in_progress" : "completed";
    void persistLifeGoal({ ...goal, status: nextStatus });
  }

  const items = useMemo<PanelGoal[]>(() => {
    const annual = goals.map<PanelGoal>((goal) => ({ kind: "annual", goal }));
    const lifeForYear = lifeGoals
      .filter(
        (goal) =>
          !goal.archived && yearOfDate(goal.targetDate) === 2026,
      )
      .sort((a, b) => {
        if (a.targetDate && b.targetDate) {
          return a.targetDate.localeCompare(b.targetDate);
        }
        if (a.targetDate) return -1;
        if (b.targetDate) return 1;
        return a.title.localeCompare(b.title);
      })
      .map<PanelGoal>((goal) => ({ kind: "life", goal }));
    return [...annual, ...lifeForYear];
  }, [goals, lifeGoals]);

  const completedCount = useMemo(
    () => items.filter((item) => item.goal.status === "completed").length,
    [items],
  );

  if (loading) {
    return (
      <section
        aria-label="Cargando metas 2026"
        className="libertad-surface rounded-lg p-5 sm:p-6"
      >
        <div className="h-4 w-24 animate-pulse rounded bg-stone-200" />
        <div className="mt-3 h-7 w-52 animate-pulse rounded bg-stone-200" />
        <div className="mt-6 grid gap-3">
          {[0, 1, 2].map((item) => (
            <div
              className="h-20 animate-pulse rounded-md bg-stone-100"
              key={item}
            />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="libertad-surface rounded-lg p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-emerald-800">Plan anual</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-950">
            Metas 2026
          </h2>
          <p className="mt-2 text-sm leading-6 text-stone-600">
            Seis compromisos concretos para este año. El progreso del bot es
            una referencia personal y no modifica tus inversiones.
          </p>
        </div>
        <div className="shrink-0 rounded-md border border-stone-200 bg-stone-50 px-3 py-2 text-right">
          <p className="text-xs font-medium text-stone-500">Cumplidas</p>
          <p className="mt-0.5 text-lg font-semibold text-stone-950">
            {completedCount} de {items.length}
          </p>
        </div>
      </div>

      {error ? (
        <div
          className="mt-5 flex flex-col gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between"
          role="alert"
        >
          <span>{error}</span>
          <button
            className="min-h-10 rounded-md border border-red-300 bg-white px-3 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
            type="button"
            onClick={() =>
              failedGoal ? void persistGoal(failedGoal) : void loadGoals()
            }
          >
            Reintentar
          </button>
        </div>
      ) : null}

      <div className="mt-6 divide-y divide-stone-200 border-y border-stone-200">
        {items.map((item) => {
          if (item.kind === "annual") {
            const goal = item.goal;
            const completed = goal.status === "completed";
            const progressPercent = annualGoalProgressPercent(goal);
            const busy = savingId === goal.id;

            return (
              <article
                className="grid gap-4 py-5 sm:grid-cols-[auto_minmax(0,1fr)]"
                key={goal.id}
              >
                <button
                  aria-checked={completed}
                  aria-label={`${completed ? "Marcar en proceso" : "Marcar cumplida"}: ${goal.title}`}
                  className={`mt-0.5 flex size-11 items-center justify-center rounded-md border text-lg font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                    completed
                      ? "border-emerald-700 bg-emerald-700 text-white"
                      : "border-amber-300 bg-amber-50 text-amber-800 hover:border-amber-500"
                  }`}
                  disabled={busy}
                  role="checkbox"
                  type="button"
                  onClick={() =>
                    updateStatus(
                      goal,
                      completed ? "in_progress" : "completed",
                    )
                  }
                >
                  <span aria-hidden="true">{completed ? "✓" : "↗"}</span>
                </button>

                <div className="min-w-0">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold leading-6 ${
                          completed ? "text-stone-500" : "text-stone-950"
                        }`}
                      >
                        {goal.title}
                      </p>
                      <p className="mt-1 text-xs font-medium text-stone-500">
                        {goal.deadlineLabel}
                      </p>
                    </div>
                    <span
                      className={`inline-flex min-h-8 shrink-0 items-center rounded-md border px-2.5 text-xs font-semibold ${
                        completed
                          ? "border-green-200 bg-green-50 text-green-800"
                          : "border-amber-200 bg-amber-50 text-amber-800"
                      }`}
                    >
                      {busy
                        ? "Guardando…"
                        : completed
                          ? "Cumplida"
                          : "En proceso"}
                    </span>
                  </div>

                  {goal.progressTarget !== undefined ? (
                    <div className="mt-4 max-w-xl">
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <label className="grid gap-1.5">
                          <span className="text-xs font-medium text-stone-500">
                            Progreso actual
                          </span>
                          <span className="flex min-h-10 items-center rounded-md border border-stone-200 bg-white px-3 focus-within:border-emerald-700 focus-within:ring-2 focus-within:ring-emerald-700/10">
                            <span className="mr-2 text-xs font-semibold text-stone-500">
                              {goal.progressUnit}
                            </span>
                            <input
                              className="w-24 bg-transparent text-sm font-semibold text-stone-950 outline-none"
                              inputMode="decimal"
                              min="0"
                              step="100"
                              type="number"
                              value={progressDrafts[goal.id] ?? ""}
                              onBlur={() => commitProgress(goal)}
                              onChange={(event) =>
                                setProgressDrafts((current) => ({
                                  ...current,
                                  [goal.id]: event.target.value,
                                }))
                              }
                              onKeyDown={(event) => {
                                if (event.key === "Enter") {
                                  event.currentTarget.blur();
                                }
                              }}
                            />
                          </span>
                        </label>
                        <p className="text-sm font-semibold text-stone-700">
                          {goal.progressUnit} {formatNumber(goal.progressCurrent ?? 0)} / {formatNumber(goal.progressTarget)}
                        </p>
                      </div>
                      <div
                        aria-label={`Progreso ${Math.round(progressPercent ?? 0)}%`}
                        aria-valuemax={100}
                        aria-valuemin={0}
                        aria-valuenow={Math.round(progressPercent ?? 0)}
                        className="mt-3 h-2 overflow-hidden rounded-sm bg-stone-200"
                        role="progressbar"
                      >
                        <div
                          className="h-full bg-[var(--positive)] transition-[width]"
                          style={{ width: `${progressPercent ?? 0}%` }}
                        />
                      </div>
                    </div>
                  ) : null}
                </div>
              </article>
            );
          }

          const goal = item.goal;
          const completed = goal.status === "completed";
          const busy = savingId === goal.id;
          const statusLabel =
            goal.status === "pending"
              ? "Pendiente"
              : goal.status === "in_progress"
                ? "En curso"
                : "Cumplida";
          const scopeLabel = goal.area
            ? `${lifeFamilyLabel(goal.family)} · ${lifeAreaLabel(goal.family, goal.area)}`
            : lifeFamilyLabel(goal.family);

          return (
            <article
              className="grid gap-4 py-5 sm:grid-cols-[auto_minmax(0,1fr)]"
              key={`life-${goal.id}`}
            >
              <button
                aria-checked={completed}
                aria-label={`${completed ? "Marcar en proceso" : "Marcar cumplida"}: ${goal.title}`}
                className={`mt-0.5 flex size-11 items-center justify-center rounded-md border text-lg font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                  completed
                    ? "border-emerald-700 bg-emerald-700 text-white"
                    : "border-amber-300 bg-amber-50 text-amber-800 hover:border-amber-500"
                }`}
                disabled={busy}
                role="checkbox"
                type="button"
                onClick={() => toggleLifeStatus(goal)}
              >
                <span aria-hidden="true">{completed ? "✓" : "↗"}</span>
              </button>

              <div className="min-w-0">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold leading-6 ${
                        completed ? "text-stone-500" : "text-stone-950"
                      }`}
                    >
                      {goal.title}
                    </p>
                    <p className="mt-1 text-xs font-medium text-stone-500">
                      {goal.targetDate
                        ? formatLifeGoalDate(goal.targetDate)
                        : ""}
                      {goal.targetDate && scopeLabel ? " · " : ""}
                      {scopeLabel}
                    </p>
                  </div>
                  <span
                    className={`inline-flex min-h-8 shrink-0 items-center rounded-md border px-2.5 text-xs font-semibold ${
                      completed
                        ? "border-green-200 bg-green-50 text-green-800"
                        : "border-amber-200 bg-amber-50 text-amber-800"
                    }`}
                  >
                    {busy ? "Guardando…" : statusLabel}
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("es-UY", {
    maximumFractionDigits: 2,
  }).format(value);
}

function formatLifeGoalDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat("es-UY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "No se pudo guardar la meta.";
}

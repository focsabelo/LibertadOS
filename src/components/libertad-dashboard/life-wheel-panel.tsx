"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AnnualGoalsPanel } from "@/components/libertad-dashboard/annual-goals-panel";
import {
  LIFE_FAMILIES,
  isCompleteLifeWheel,
  lifeAreaLabel,
  lifeFamilyLabel,
  type LifeAreaId,
  type LifeAreaStatus,
  type LifeFamilyId,
  type LifeGoal,
  type LifeGoalStatus,
  type LifeWheelArea,
} from "@/lib/life-wheel";
import {
  createLifeGoal,
  deleteLifeGoal,
  initializeLifeWheel,
  loadLifeWheelData,
  saveLifeGoal,
  saveLifeWheelArea,
  type NewLifeGoal,
} from "@/lib/life-wheel-persistence";

type LifeWheelPanelProps = {
  supabase: SupabaseClient;
  userId: string;
};

type SaveState = "idle" | "saving" | "saved" | "error";
type GoalFilter = "all" | LifeGoalStatus;

const areaStatusOptions: {
  id: LifeAreaStatus;
  label: string;
  shortLabel: string;
  symbol: string;
  fill: string;
  text: string;
  button: string;
}[] = [
  {
    id: "attention",
    label: "Necesita atención",
    shortLabel: "Atención",
    symbol: "!",
    fill: "var(--life-low)",
    text: "var(--negative-text)",
    button: "border-red-200 bg-red-50 text-red-800",
  },
  {
    id: "improving",
    label: "En mejora",
    shortLabel: "En mejora",
    symbol: "↗",
    fill: "var(--life-mid)",
    text: "var(--warning-text)",
    button: "border-amber-200 bg-amber-50 text-amber-800",
  },
  {
    id: "good",
    label: "Está bien",
    shortLabel: "Está bien",
    symbol: "✓",
    fill: "var(--life-high)",
    text: "var(--positive-text)",
    button: "border-green-200 bg-green-50 text-green-800",
  },
];

const goalStatusOptions: { id: LifeGoalStatus; label: string }[] = [
  { id: "pending", label: "Pendiente" },
  { id: "in_progress", label: "En curso" },
  { id: "completed", label: "Cumplida" },
];

const emptyGoalDraft: NewLifeGoal = {
  title: "",
  family: "relationships",
  area: undefined,
  targetDate: undefined,
  status: "pending",
};

export function LifeWheelPanel({ supabase, userId }: LifeWheelPanelProps) {
  const [areas, setAreas] = useState<LifeWheelArea[]>([]);
  const [goals, setGoals] = useState<LifeGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [setupStatuses, setSetupStatuses] = useState<
    Partial<Record<LifeAreaId, LifeAreaStatus>>
  >({});
  const [selectedAreaKey, setSelectedAreaKey] = useState("relationships:love");
  const [goalFilter, setGoalFilter] = useState<GoalFilter>("all");
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalDraft, setGoalDraft] = useState<NewLifeGoal>(emptyGoalDraft);
  const [editingGoal, setEditingGoal] = useState<LifeGoal | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState("");
  const [goalBusyId, setGoalBusyId] = useState("");
  const [creatingGoal, setCreatingGoal] = useState(false);
  const areasRef = useRef<LifeWheelArea[]>([]);
  const retryRef = useRef<(() => void) | null>(null);
  const visionTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const saveQueuesRef = useRef<Map<string, Promise<void>>>(new Map());

  useEffect(() => {
    areasRef.current = areas;
  }, [areas]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    retryRef.current = () => void loadData();

    try {
      const loaded = await loadLifeWheelData(supabase, userId);
      setAreas(loaded.areas);
      setGoals(loaded.goals);
      setSetupStatuses(
        Object.fromEntries(
          loaded.areas.map((area) => [area.area, area.status]),
        ) as Partial<Record<LifeAreaId, LifeAreaStatus>>,
      );
      setSaveState("idle");
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [supabase, userId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const timers = visionTimersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
    };
  }, []);

  const wheelIsActive = isCompleteLifeWheel(areas);
  const setupIsComplete = LIFE_FAMILIES.every((family) =>
    family.areas.every((area) => Boolean(setupStatuses[area.id])),
  );

  const enqueueAreaSave = useCallback(
    (nextArea: LifeWheelArea) => {
      const key = areaKey(nextArea);
      const previous = saveQueuesRef.current.get(key) ?? Promise.resolve();
      setSaveState("saving");

      const queued = previous
        .catch(() => undefined)
        .then(async () => {
          await saveLifeWheelArea(supabase, userId, nextArea);
        })
        .then(() => {
          setSaveState("saved");
          setError("");
        })
        .catch((saveError) => {
          setSaveState("error");
          setError(errorMessage(saveError));
          retryRef.current = () => {
            const latest = areasRef.current.find(
              (candidate) => areaKey(candidate) === key,
            );
            if (latest) {
              enqueueAreaSave(latest);
            }
          };
        });

      saveQueuesRef.current.set(key, queued);
    },
    [supabase, userId],
  );

  async function handleActivateWheel() {
    if (!setupIsComplete) {
      return;
    }

    const initialAreas: LifeWheelArea[] = [];
    LIFE_FAMILIES.forEach((family) => {
      family.areas.forEach((area) => {
        const status = setupStatuses[area.id];
        if (status) {
          initialAreas.push({
            family: family.id,
            area: area.id,
            status,
            vision:
              areas.find((saved) => saved.area === area.id)?.vision ?? "",
          });
        }
      });
    });

    setSaveState("saving");
    setError("");
    try {
      const saved = await initializeLifeWheel(supabase, userId, initialAreas);
      setAreas(saved);
      setSaveState("saved");
    } catch (saveError) {
      setSaveState("error");
      setError(errorMessage(saveError));
      retryRef.current = () => void handleActivateWheel();
    }
  }

  function updateAreaStatus(current: LifeWheelArea, status: LifeAreaStatus) {
    const next = { ...current, status };
    setAreas((items) =>
      items.map((item) => (areaKey(item) === areaKey(current) ? next : item)),
    );
    enqueueAreaSave(next);
  }

  function updateAreaVision(current: LifeWheelArea, vision: string) {
    const next = { ...current, vision: vision.slice(0, 2000) };
    const key = areaKey(current);
    setAreas((items) =>
      items.map((item) => (areaKey(item) === key ? next : item)),
    );

    const existingTimer = visionTimersRef.current.get(key);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    visionTimersRef.current.set(
      key,
      setTimeout(() => {
        visionTimersRef.current.delete(key);
        enqueueAreaSave(next);
      }, 650),
    );
  }

  async function handleCreateGoal(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatingGoal(true);
    setError("");

    try {
      const saved = await createLifeGoal(supabase, userId, goalDraft);
      setGoals((items) => [saved, ...items]);
      setGoalDraft(emptyGoalDraft);
      setShowGoalForm(false);
    } catch (saveError) {
      setError(errorMessage(saveError));
      retryRef.current = null;
    } finally {
      setCreatingGoal(false);
    }
  }

  async function persistGoal(nextGoal: LifeGoal) {
    setGoalBusyId(nextGoal.id);
    setError("");

    try {
      const saved = await saveLifeGoal(supabase, userId, nextGoal);
      setGoals((items) =>
        items.map((item) => (item.id === saved.id ? saved : item)),
      );
      setEditingGoal(null);
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setGoalBusyId("");
    }
  }

  async function handleDeleteGoal(goalId: string) {
    setGoalBusyId(goalId);
    setError("");

    try {
      await deleteLifeGoal(supabase, userId, goalId);
      setGoals((items) => items.filter((item) => item.id !== goalId));
      setPendingDeleteId("");
    } catch (deleteError) {
      setError(errorMessage(deleteError));
    } finally {
      setGoalBusyId("");
    }
  }

  const visibleGoals = useMemo(
    () =>
      goals.filter(
        (goal) =>
          !goal.archived &&
          (goalFilter === "all" || goal.status === goalFilter),
      ),
    [goalFilter, goals],
  );
  const selectedArea =
    areas.find((area) => areaKey(area) === selectedAreaKey) ?? areas[0];

  if (loading) {
    return <LifeWheelLoading />;
  }

  return (
    <section className="grid gap-5">
      <section className="libertad-surface rounded-lg p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-emerald-800">Vida</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-950">
              Rueda de la vida
            </h1>
            <p className="mt-2 text-sm leading-6 text-stone-600">
              Una lectura honesta de lo que necesita atención y de la vida que
              querés construir. No modifica tus datos financieros.
            </p>
          </div>
          {wheelIsActive ? (
            <SaveStateLabel state={saveState} />
          ) : null}
        </div>
      </section>

      {error ? (
        <div
          className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between"
          role="alert"
        >
          <span>{error}</span>
          {retryRef.current ? (
            <button
              className="min-h-10 shrink-0 rounded-md border border-red-300 bg-white px-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
              type="button"
              onClick={() => retryRef.current?.()}
            >
              Reintentar
            </button>
          ) : null}
        </div>
      ) : null}

      {!wheelIsActive ? (
        <>
          <LifeWheelSetup
            busy={saveState === "saving"}
            complete={setupIsComplete}
            statuses={setupStatuses}
            onActivate={() => void handleActivateWheel()}
            onStatusChange={(area, status) =>
              setSetupStatuses((current) => ({ ...current, [area]: status }))
            }
          />
          <AnnualGoalsPanel supabase={supabase} userId={userId} />
        </>
      ) : (
        <>
          <section className="libertad-surface grid gap-7 rounded-lg p-5 sm:p-6 lg:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.15fr)] lg:items-center">
            <LifeWheelSummary
              areas={areas}
              selectedAreaKey={selectedAreaKey}
              onSelect={setSelectedAreaKey}
            />
            <div>
              <p className="text-sm font-semibold text-stone-950">
                Lectura rápida
              </p>
              <p className="mt-1 text-sm leading-6 text-stone-600">
                El color muestra tu evaluación actual. La visión debajo marca
                la dirección, no una puntuación.
              </p>
              <div className="mt-5 grid gap-4">
                {LIFE_FAMILIES.map((family) => (
                  <div
                    className="border-t border-stone-200 pt-4 first:border-t-0 first:pt-0"
                    key={family.id}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <p className="text-sm font-semibold text-stone-950">
                        {family.label}
                      </p>
                      <span className="text-xs text-stone-500">
                        {family.areas.length} áreas
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {family.areas.map((area) => {
                        const item = areas.find(
                          (candidate) => candidate.area === area.id,
                        );
                        if (!item) return null;
                        const option = statusOption(item.status);
                        return (
                          <button
                            className={`min-h-10 rounded-md border px-3 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${option.button}`}
                            key={area.id}
                            type="button"
                            onClick={() => setSelectedAreaKey(areaKey(item))}
                          >
                            <span aria-hidden="true" className="mr-1.5">
                              {option.symbol}
                            </span>
                            {area.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <AnnualGoalsPanel supabase={supabase} userId={userId} />

          <section className="libertad-surface rounded-lg p-5 sm:p-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-emerald-800">
                Área seleccionada
              </p>
              <h2 className="mt-1 text-xl font-semibold text-stone-950">
                Qué querés cuidar
              </h2>
              <p className="mt-2 text-sm leading-6 text-stone-600">
                Elegí un área en la rueda o en la lectura rápida. Acá podés
                actualizar su estado y describir cómo se ve cuando está bien
                encaminada.
              </p>
            </div>

            {selectedArea ? (
              <div className="mt-5 border-t border-stone-200">
                <LifeAreaEditor
                  area={selectedArea}
                  selected
                  onAreaChange={setSelectedAreaKey}
                  onSelect={() => setSelectedAreaKey(areaKey(selectedArea))}
                  onStatusChange={(status) =>
                    updateAreaStatus(selectedArea, status)
                  }
                  onVisionChange={(vision) =>
                    updateAreaVision(selectedArea, vision)
                  }
                />
              </div>
            ) : null}
          </section>

          <GoalsSection
            busyId={goalBusyId}
            creating={creatingGoal}
            draft={goalDraft}
            editingGoal={editingGoal}
            filter={goalFilter}
            goals={visibleGoals}
            pendingDeleteId={pendingDeleteId}
            showForm={showGoalForm}
            onArchive={(goal) => void persistGoal({ ...goal, archived: true })}
            onCreate={(event) => void handleCreateGoal(event)}
            onDelete={(goalId) => void handleDeleteGoal(goalId)}
            onDraftChange={setGoalDraft}
            onEditChange={setEditingGoal}
            onEditSave={(goal) => void persistGoal(goal)}
            onFilterChange={setGoalFilter}
            onPendingDeleteChange={setPendingDeleteId}
            onShowFormChange={setShowGoalForm}
            onStatusChange={(goal, status) =>
              void persistGoal({ ...goal, status })
            }
          />
        </>
      )}
    </section>
  );
}

function LifeWheelSetup({
  busy,
  complete,
  statuses,
  onActivate,
  onStatusChange,
}: {
  busy: boolean;
  complete: boolean;
  statuses: Partial<Record<LifeAreaId, LifeAreaStatus>>;
  onActivate: () => void;
  onStatusChange: (area: LifeAreaId, status: LifeAreaStatus) => void;
}) {
  const completedCount = Object.keys(statuses).length;

  return (
    <section className="libertad-surface rounded-lg p-5 sm:p-6">
      <div className="max-w-2xl">
        <p className="text-sm font-semibold text-emerald-800">Primer paso</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-950">
          Configura tu rueda
        </h2>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Elegí el estado que mejor representa cada área hoy. Ninguna opción se
          completa por defecto y después vas a poder cambiarla cuando quieras.
        </p>
      </div>

      <div className="mt-7 grid gap-7">
        {LIFE_FAMILIES.map((family) => (
          <fieldset className="grid gap-3" key={family.id}>
            <legend className="text-base font-semibold text-stone-950">
              {family.label}
            </legend>
            {family.areas.map((area) => (
              <div
                className="grid gap-3 border-t border-stone-200 py-4 sm:grid-cols-[minmax(140px,0.45fr)_minmax(0,1fr)] sm:items-center"
                key={area.id}
              >
                <span className="text-sm font-semibold text-stone-800">
                  {area.label}
                </span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {areaStatusOptions.map((option) => {
                    const selected = statuses[area.id] === option.id;
                    return (
                      <button
                        aria-pressed={selected}
                        className={`min-h-11 rounded-md border px-3 text-left text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                          selected
                            ? option.button
                            : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                        }`}
                        key={option.id}
                        type="button"
                        onClick={() => onStatusChange(area.id, option.id)}
                      >
                        <span aria-hidden="true" className="mr-1.5">
                          {option.symbol}
                        </span>
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </fieldset>
        ))}
      </div>

      <div className="mt-7 flex flex-col gap-3 border-t border-stone-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-medium text-stone-600">
          {completedCount} de 9 áreas evaluadas
        </p>
        <button
          className="min-h-11 rounded-md bg-stone-950 px-5 text-sm font-semibold text-white transition-colors hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:bg-stone-300"
          disabled={!complete || busy}
          type="button"
          onClick={onActivate}
        >
          {busy ? "Activando…" : "Activar rueda"}
        </button>
      </div>
    </section>
  );
}

function LifeWheelSummary({
  areas,
  selectedAreaKey,
  onSelect,
}: {
  areas: LifeWheelArea[];
  selectedAreaKey: string;
  onSelect: (key: string) => void;
}) {
  const orderedAreas = LIFE_FAMILIES.flatMap((family) =>
    family.areas.map((definition) =>
      areas.find((area) => area.area === definition.id),
    ),
  ).filter((area): area is LifeWheelArea => Boolean(area));

  return (
    <div className="mx-auto w-full max-w-[360px]">
      <svg
        aria-label="Rueda de la vida con nueve áreas evaluadas"
        className="mx-auto block h-auto w-full"
        role="img"
        viewBox="0 0 320 320"
      >
        <title>Resumen de la rueda de la vida</title>
        {orderedAreas.map((area, index) => {
          const option = statusOption(area.status);
          const start = -90 + index * 40 + 1.8;
          const end = -90 + (index + 1) * 40 - 1.8;
          const labelPoint = polarPoint(160, 160, 105, (start + end) / 2);
          return (
            <g aria-hidden="true" key={areaKey(area)}>
              <path
                className="cursor-pointer transition-opacity hover:opacity-80"
                d={donutSegmentPath(160, 160, 138, 72, start, end)}
                fill={option.fill}
                stroke={selectedAreaKey === areaKey(area) ? "var(--foreground)" : "var(--surface)"}
                strokeWidth={selectedAreaKey === areaKey(area) ? 2.5 : 1.5}
                onClick={() => onSelect(areaKey(area))}
              />
              <text
                dominantBaseline="middle"
                fill={option.text}
                fontSize="9.5"
                fontWeight="700"
                textAnchor="middle"
                x={labelPoint.x}
                y={labelPoint.y}
              >
                {lifeAreaLabel(area.family, area.area)}
              </text>
            </g>
          );
        })}
        <circle cx="160" cy="160" fill="var(--surface-quiet)" r="66" />
        <text
          fill="var(--foreground)"
          fontSize="15"
          fontWeight="700"
          textAnchor="middle"
          x="160"
          y="156"
        >
          Tu vida
        </text>
        <text
          fill="var(--muted)"
          fontSize="10"
          textAnchor="middle"
          x="160"
          y="174"
        >
          9 áreas
        </text>
      </svg>
      <div aria-label="Elegir un área" className="mt-3 grid grid-cols-3 gap-1.5">
        {orderedAreas.map((area) => (
          <button
            aria-pressed={selectedAreaKey === areaKey(area)}
            className="min-h-10 rounded-md border border-stone-200 bg-white px-2 text-xs font-semibold text-stone-700 hover:border-stone-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 aria-pressed:border-stone-800 aria-pressed:text-stone-950"
            key={areaKey(area)}
            type="button"
            onClick={() => onSelect(areaKey(area))}
          >
            {lifeAreaLabel(area.family, area.area)}
          </button>
        ))}
      </div>
    </div>
  );
}

function LifeAreaEditor({
  area,
  selected,
  onAreaChange,
  onSelect,
  onStatusChange,
  onVisionChange,
}: {
  area: LifeWheelArea;
  selected: boolean;
  onAreaChange: (areaKey: string) => void;
  onSelect: () => void;
  onStatusChange: (status: LifeAreaStatus) => void;
  onVisionChange: (vision: string) => void;
}) {
  return (
    <div
      className={`grid gap-4 py-5 lg:grid-cols-[minmax(150px,0.38fr)_minmax(330px,0.82fr)_minmax(360px,1.1fr)] lg:items-start ${
        selected ? "bg-stone-50/70" : ""
      }`}
      id={`life-area-${area.area}`}
      onFocus={onSelect}
    >
      <label className="grid gap-2 px-1">
        <span className="text-xs font-semibold uppercase tracking-[0.1em] text-stone-500">
          Área
        </span>
        <select
          aria-label="Área a cuidar"
          className="min-h-11 min-w-0 rounded-md border border-stone-200 bg-white px-3 text-sm font-medium text-stone-950 outline-none transition-colors focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
          value={areaKey(area)}
          onChange={(event) => onAreaChange(event.target.value)}
        >
          {LIFE_FAMILIES.map((family) => (
            <optgroup key={family.id} label={family.label}>
              {family.areas.map((definition) => (
                <option
                  key={`${family.id}:${definition.id}`}
                  value={`${family.id}:${definition.id}`}
                >
                  {definition.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <span className="text-xs text-stone-500">
          {lifeFamilyLabel(area.family)}
        </span>
      </label>
      <div className="grid gap-2 px-1">
        <span
          className="text-xs font-semibold uppercase tracking-[0.1em] text-stone-500"
          id={`life-area-status-${area.area}`}
        >
          Estado actual
        </span>
        <div
          aria-labelledby={`life-area-status-${area.area}`}
          className="grid grid-cols-3 gap-2"
          role="group"
        >
          {areaStatusOptions.map((option) => (
            <button
              aria-pressed={area.status === option.id}
              className={`min-h-11 rounded-md border px-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                area.status === option.id
                  ? option.button
                  : "border-stone-200 bg-white text-stone-500 hover:border-stone-300"
              }`}
              key={option.id}
              type="button"
              onClick={() => onStatusChange(option.id)}
            >
              <span aria-hidden="true" className="mr-1">
                {option.symbol}
              </span>
              <span>{option.shortLabel}</span>
            </button>
          ))}
        </div>
      </div>
      <label className="grid gap-2 px-1">
        <span className="text-xs font-semibold uppercase tracking-[0.1em] text-stone-500">
          Mi visión
        </span>
        <textarea
          className="min-h-24 resize-y rounded-md border border-stone-200 bg-white px-3 py-2.5 text-sm leading-6 text-stone-900 outline-none transition-colors placeholder:text-stone-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
          maxLength={2000}
          placeholder="¿Cómo se ve esta parte de tu vida cuando está bien encaminada?"
          value={area.vision}
          onChange={(event) => onVisionChange(event.target.value)}
        />
      </label>
    </div>
  );
}

function GoalsSection({
  busyId,
  creating,
  draft,
  editingGoal,
  filter,
  goals,
  pendingDeleteId,
  showForm,
  onArchive,
  onCreate,
  onDelete,
  onDraftChange,
  onEditChange,
  onEditSave,
  onFilterChange,
  onPendingDeleteChange,
  onShowFormChange,
  onStatusChange,
}: {
  busyId: string;
  creating: boolean;
  draft: NewLifeGoal;
  editingGoal: LifeGoal | null;
  filter: GoalFilter;
  goals: LifeGoal[];
  pendingDeleteId: string;
  showForm: boolean;
  onArchive: (goal: LifeGoal) => void;
  onCreate: (event: React.FormEvent<HTMLFormElement>) => void;
  onDelete: (goalId: string) => void;
  onDraftChange: (draft: NewLifeGoal) => void;
  onEditChange: (goal: LifeGoal | null) => void;
  onEditSave: (goal: LifeGoal) => void;
  onFilterChange: (filter: GoalFilter) => void;
  onPendingDeleteChange: (goalId: string) => void;
  onShowFormChange: (show: boolean) => void;
  onStatusChange: (goal: LifeGoal, status: LifeGoalStatus) => void;
}) {
  return (
    <section className="libertad-surface rounded-lg p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-emerald-800">Metas activas</p>
          <h2 className="mt-1 text-xl font-semibold text-stone-950">
            Convertir visión en dirección
          </h2>
          <p className="mt-2 text-sm leading-6 text-stone-600">
            Metas concretas, agrupadas por familia y sin sistemas de puntos.
          </p>
        </div>
        <button
          className="min-h-11 rounded-md bg-stone-950 px-4 text-sm font-semibold text-white hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          type="button"
          onClick={() => onShowFormChange(!showForm)}
        >
          {showForm ? "Cerrar formulario" : "Crear meta"}
        </button>
      </div>

      {showForm ? (
        <form
          className="mt-6 grid gap-4 rounded-lg border border-stone-200 bg-stone-50 p-4 sm:grid-cols-2"
          onSubmit={onCreate}
        >
          <label className="grid gap-2 sm:col-span-2">
            <span className="text-sm font-medium text-stone-700">Meta</span>
            <input
              autoFocus
              className="min-h-11 rounded-md border border-stone-200 bg-white px-3 text-sm text-stone-950 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
              maxLength={160}
              placeholder="Ej. Organizar un encuentro familiar"
              required
              value={draft.title}
              onChange={(event) =>
                onDraftChange({ ...draft, title: event.target.value })
              }
            />
          </label>
          <GoalFamilyFields
            area={draft.area}
            family={draft.family}
            onChange={(family, area) =>
              onDraftChange({ ...draft, family, area })
            }
          />
          <label className="grid gap-2">
            <span className="text-sm font-medium text-stone-700">
              Fecha objetivo <span className="font-normal text-stone-400">(opcional)</span>
            </span>
            <input
              className="min-h-11 rounded-md border border-stone-200 bg-white px-3 text-sm text-stone-950 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
              type="date"
              value={draft.targetDate ?? ""}
              onChange={(event) =>
                onDraftChange({
                  ...draft,
                  targetDate: event.target.value || undefined,
                })
              }
            />
          </label>
          <div className="flex justify-end sm:col-span-2">
            <button
              className="min-h-11 rounded-md bg-stone-950 px-5 text-sm font-semibold text-white hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:bg-stone-300"
              disabled={creating || !draft.title.trim()}
              type="submit"
            >
              {creating ? "Guardando…" : "Guardar meta"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filtrar metas">
        {[
          { id: "all" as const, label: "Todas" },
          ...goalStatusOptions,
        ].map((option) => (
          <button
            aria-pressed={filter === option.id}
            className="min-h-10 rounded-md border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-600 hover:border-stone-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 aria-pressed:border-stone-900 aria-pressed:bg-stone-900 aria-pressed:text-white"
            key={option.id}
            type="button"
            onClick={() => onFilterChange(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {goals.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-stone-300 bg-white px-4 py-5">
          <p className="text-sm font-semibold text-stone-950">
            No hay metas en esta vista
          </p>
          <p className="mt-1 text-sm leading-6 text-stone-600">
            Una meta convierte una visión en una dirección concreta. Podés
            empezar por la familia que hoy necesita más atención.
          </p>
        </div>
      ) : (
        <div className="mt-7 grid gap-8">
          {LIFE_FAMILIES.map((family) => {
            const familyGoals = goals.filter(
              (goal) => goal.family === family.id,
            );
            if (familyGoals.length === 0) return null;
            return (
              <div key={family.id}>
                <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                  <h3 className="text-base font-semibold text-stone-950">
                    {family.label}
                  </h3>
                  <span className="text-xs text-stone-500">
                    {familyGoals.length} {familyGoals.length === 1 ? "meta" : "metas"}
                  </span>
                </div>
                <div className="divide-y divide-stone-200">
                  {familyGoals.map((goal) =>
                    editingGoal?.id === goal.id ? (
                      <GoalEditForm
                        busy={busyId === goal.id}
                        goal={editingGoal}
                        key={goal.id}
                        onCancel={() => onEditChange(null)}
                        onChange={onEditChange}
                        onSave={() => onEditSave(editingGoal)}
                      />
                    ) : (
                      <div
                        className="grid gap-3 py-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center"
                        key={goal.id}
                      >
                        <div className="min-w-0">
                          <p className={`text-sm font-semibold ${goal.status === "completed" ? "text-stone-500 line-through" : "text-stone-950"}`}>
                            {goal.title}
                          </p>
                          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-stone-500">
                            <span>
                              {goal.area
                                ? lifeAreaLabel(goal.family, goal.area)
                                : "Toda la familia"}
                            </span>
                            {goal.targetDate ? (
                              <span>Objetivo: {formatGoalDate(goal.targetDate)}</span>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Estado de ${goal.title}`}
                            className="min-h-10 rounded-md border border-stone-200 bg-white px-2 text-xs font-semibold text-stone-700 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
                            disabled={busyId === goal.id}
                            value={goal.status}
                            onChange={(event) =>
                              onStatusChange(
                                goal,
                                event.target.value as LifeGoalStatus,
                              )
                            }
                          >
                            {goalStatusOptions.map((option) => (
                              <option key={option.id} value={option.id}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                          <button
                            className="min-h-10 rounded-md border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-600 hover:border-stone-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                            type="button"
                            onClick={() => onEditChange(goal)}
                          >
                            Editar
                          </button>
                          <button
                            className="min-h-10 rounded-md border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-600 hover:border-stone-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                            disabled={busyId === goal.id}
                            type="button"
                            onClick={() => onArchive(goal)}
                          >
                            Archivar
                          </button>
                          {pendingDeleteId === goal.id ? (
                            <>
                              <button
                                className="min-h-10 rounded-md border border-red-300 bg-red-50 px-3 text-xs font-semibold text-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                                disabled={busyId === goal.id}
                                type="button"
                                onClick={() => onDelete(goal.id)}
                              >
                                Confirmar
                              </button>
                              <button
                                className="min-h-10 px-2 text-xs font-semibold text-stone-500"
                                type="button"
                                onClick={() => onPendingDeleteChange("")}
                              >
                                Cancelar
                              </button>
                            </>
                          ) : (
                            <button
                              className="min-h-10 px-2 text-xs font-semibold text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                              type="button"
                              onClick={() => onPendingDeleteChange(goal.id)}
                            >
                              Eliminar
                            </button>
                          )}
                        </div>
                      </div>
                    ),
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function GoalEditForm({
  busy,
  goal,
  onCancel,
  onChange,
  onSave,
}: {
  busy: boolean;
  goal: LifeGoal;
  onCancel: () => void;
  onChange: (goal: LifeGoal) => void;
  onSave: () => void;
}) {
  return (
    <div className="grid gap-4 bg-stone-50 px-3 py-4 sm:grid-cols-2">
      <label className="grid gap-2 sm:col-span-2">
        <span className="text-xs font-semibold uppercase tracking-[0.1em] text-stone-500">
          Meta
        </span>
        <input
          className="min-h-11 rounded-md border border-stone-200 bg-white px-3 text-sm text-stone-950 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
          maxLength={160}
          value={goal.title}
          onChange={(event) => onChange({ ...goal, title: event.target.value })}
        />
      </label>
      <GoalFamilyFields
        area={goal.area}
        family={goal.family}
        onChange={(family, area) => onChange({ ...goal, family, area })}
      />
      <label className="grid gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.1em] text-stone-500">
          Fecha objetivo
        </span>
        <input
          className="min-h-11 rounded-md border border-stone-200 bg-white px-3 text-sm text-stone-950 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
          type="date"
          value={goal.targetDate ?? ""}
          onChange={(event) =>
            onChange({ ...goal, targetDate: event.target.value || undefined })
          }
        />
      </label>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <button
          className="min-h-10 px-3 text-xs font-semibold text-stone-600"
          type="button"
          onClick={onCancel}
        >
          Cancelar
        </button>
        <button
          className="min-h-10 rounded-md bg-stone-950 px-4 text-xs font-semibold text-white disabled:bg-stone-300"
          disabled={busy || !goal.title.trim()}
          type="button"
          onClick={onSave}
        >
          {busy ? "Guardando…" : "Guardar cambios"}
        </button>
      </div>
    </div>
  );
}

function GoalFamilyFields({
  family,
  area,
  onChange,
}: {
  family: LifeFamilyId;
  area?: LifeAreaId;
  onChange: (family: LifeFamilyId, area?: LifeAreaId) => void;
}) {
  const familyDefinition = LIFE_FAMILIES.find((item) => item.id === family);

  return (
    <>
      <label className="grid gap-2">
        <span className="text-sm font-medium text-stone-700">Familia</span>
        <select
          className="min-h-11 rounded-md border border-stone-200 bg-white px-3 text-sm text-stone-950 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
          value={family}
          onChange={(event) =>
            onChange(event.target.value as LifeFamilyId, undefined)
          }
        >
          {LIFE_FAMILIES.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-2">
        <span className="text-sm font-medium text-stone-700">
          Subárea <span className="font-normal text-stone-400">(opcional)</span>
        </span>
        <select
          className="min-h-11 rounded-md border border-stone-200 bg-white px-3 text-sm text-stone-950 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
          value={area ?? ""}
          onChange={(event) =>
            onChange(
              family,
              (event.target.value || undefined) as LifeAreaId | undefined,
            )
          }
        >
          <option value="">Toda la familia</option>
          {familyDefinition?.areas.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

function LifeWheelLoading() {
  return (
    <section className="grid gap-5" aria-label="Cargando rueda de la vida">
      <div className="libertad-surface rounded-lg p-6">
        <div className="h-4 w-20 animate-pulse rounded bg-stone-200" />
        <div className="mt-3 h-8 w-56 animate-pulse rounded bg-stone-200" />
        <div className="mt-4 h-4 w-full max-w-xl animate-pulse rounded bg-stone-100" />
      </div>
      <div className="libertad-surface grid gap-6 rounded-lg p-6 lg:grid-cols-2">
        <div className="mx-auto aspect-square w-full max-w-72 animate-pulse rounded-full bg-stone-100" />
        <div className="grid content-center gap-3">
          {[0, 1, 2].map((item) => (
            <div className="h-16 animate-pulse rounded bg-stone-100" key={item} />
          ))}
        </div>
      </div>
    </section>
  );
}

function SaveStateLabel({ state }: { state: SaveState }) {
  if (state === "idle") {
    return null;
  }

  const label =
    state === "saving"
      ? "Guardando…"
      : state === "saved"
        ? "Guardado"
        : "Sin sincronizar";

  return (
    <span
      className={`inline-flex min-h-9 items-center rounded-md border px-3 text-xs font-semibold ${
        state === "error"
          ? "border-red-200 bg-red-50 text-red-800"
          : "border-stone-200 bg-stone-50 text-stone-600"
      }`}
    >
      {label}
    </span>
  );
}

function statusOption(status: LifeAreaStatus) {
  return areaStatusOptions.find((option) => option.id === status)!;
}

function areaKey(area: Pick<LifeWheelArea, "family" | "area">) {
  return `${area.family}:${area.area}`;
}

function polarPoint(cx: number, cy: number, radius: number, angle: number) {
  const radians = (angle * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(radians),
    y: cy + radius * Math.sin(radians),
  };
}

function donutSegmentPath(
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number,
  startAngle: number,
  endAngle: number,
) {
  const outerStart = polarPoint(cx, cy, outerRadius, startAngle);
  const outerEnd = polarPoint(cx, cy, outerRadius, endAngle);
  const innerEnd = polarPoint(cx, cy, innerRadius, endAngle);
  const innerStart = polarPoint(cx, cy, innerRadius, startAngle);

  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${outerRadius} ${outerRadius} 0 0 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A ${innerRadius} ${innerRadius} 0 0 0 ${innerStart.x} ${innerStart.y}`,
    "Z",
  ].join(" ");
}

function formatGoalDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat("es-UY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "No se pudo completar la acción.";
}

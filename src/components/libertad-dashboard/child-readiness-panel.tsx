"use client";

import { useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  CHILD_READINESS_CATEGORIES,
  CHILD_READINESS_CATEGORY_LABELS,
  childReadinessProgress,
  type ChildReadinessCategory,
  type ChildReadinessCriterion,
} from "@/lib/child-readiness";
import {
  createChildReadinessCriterion,
  deleteChildReadinessCriterion,
  loadOrInitializeChildReadinessCriteria,
  saveChildReadinessCriterion,
} from "@/lib/child-readiness-persistence";

type ChildReadinessPanelProps = {
  supabase: SupabaseClient;
  userId: string;
};

type CriterionDraft = Pick<
  ChildReadinessCriterion,
  "title" | "description" | "category"
>;

const EMPTY_CRITERION_DRAFT: CriterionDraft = {
  title: "",
  description: "",
  category: "decision",
};

export function ChildReadinessPanel({
  supabase,
  userId,
}: ChildReadinessPanelProps) {
  const [criteria, setCriteria] = useState<ChildReadinessCriterion[]>([]);
  const [loading, setLoading] = useState(true);
  const [pendingKeys, setPendingKeys] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loadRevision, setLoadRevision] = useState(0);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<CriterionDraft | null>(null);
  const [addingCriterion, setAddingCriterion] = useState(false);
  const [newDraft, setNewDraft] = useState<CriterionDraft>(
    EMPTY_CRITERION_DRAFT,
  );
  const [confirmingDeleteKey, setConfirmingDeleteKey] = useState<string | null>(
    null,
  );
  const progress = useMemo(() => childReadinessProgress(criteria), [criteria]);

  useEffect(() => {
    let active = true;

    async function loadCriteria() {
      setLoading(true);
      setError("");

      try {
        const loaded = await loadOrInitializeChildReadinessCriteria(
          supabase,
          userId,
        );

        if (active) setCriteria(loaded);
      } catch (loadError) {
        if (active) setError(errorMessage(loadError));
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadCriteria();

    return () => {
      active = false;
    };
  }, [loadRevision, supabase, userId]);

  async function toggleCriterion(criterion: ChildReadinessCriterion) {
    const nextCriterion = {
      ...criterion,
      completed: !criterion.completed,
    };

    setError("");
    setPendingKeys((current) => [...current, criterion.key]);
    setCriteria((current) =>
      current.map((item) =>
        item.key === criterion.key ? nextCriterion : item,
      ),
    );

    try {
      const saved = await saveChildReadinessCriterion(
        supabase,
        userId,
        nextCriterion,
      );
      setCriteria((current) =>
        current.map((item) => (item.key === saved.key ? saved : item)),
      );
    } catch (saveError) {
      setCriteria((current) =>
        current.map((item) =>
          item.key === criterion.key ? criterion : item,
        ),
      );
      setError(errorMessage(saveError));
    } finally {
      setPendingKeys((current) =>
        current.filter((key) => key !== criterion.key),
      );
    }
  }

  function startEditing(criterion: ChildReadinessCriterion) {
    setEditingKey(criterion.key);
    setEditDraft({
      title: criterion.title,
      description: criterion.description,
      category: criterion.category,
    });
    setAddingCriterion(false);
    setConfirmingDeleteKey(null);
    setError("");
  }

  function stopEditing() {
    setEditingKey(null);
    setEditDraft(null);
    setConfirmingDeleteKey(null);
  }

  async function persistEditedCriterion(criterion: ChildReadinessCriterion) {
    if (!editDraft?.title.trim()) {
      setError("El criterio necesita un título.");
      return;
    }

    const nextCriterion = { ...criterion, ...editDraft };
    setPendingKeys((current) => [...current, criterion.key]);
    setError("");

    try {
      const saved = await saveChildReadinessCriterion(
        supabase,
        userId,
        nextCriterion,
      );
      setCriteria((current) =>
        current.map((item) => (item.key === saved.key ? saved : item)),
      );
      stopEditing();
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setPendingKeys((current) =>
        current.filter((key) => key !== criterion.key),
      );
    }
  }

  async function addCriterion() {
    if (!newDraft.title.trim()) {
      setError("El criterio necesita un título.");
      return;
    }

    const criterion: ChildReadinessCriterion = {
      key: `custom-${crypto.randomUUID()}`,
      ...newDraft,
      completed: false,
      sortOrder:
        Math.max(0, ...criteria.map((item) => item.sortOrder)) + 1,
    };

    setPendingKeys((current) => [...current, criterion.key]);
    setError("");

    try {
      const saved = await createChildReadinessCriterion(
        supabase,
        userId,
        criterion,
      );
      setCriteria((current) => [...current, saved]);
      setNewDraft(EMPTY_CRITERION_DRAFT);
      setAddingCriterion(false);
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setPendingKeys((current) =>
        current.filter((key) => key !== criterion.key),
      );
    }
  }

  async function removeCriterion(criterion: ChildReadinessCriterion) {
    if (criteria.length <= 1) {
      setError("La sección Hijo necesita al menos un criterio.");
      return;
    }

    setPendingKeys((current) => [...current, criterion.key]);
    setError("");

    try {
      await deleteChildReadinessCriterion(supabase, userId, criterion.key);
      setCriteria((current) =>
        current.filter((item) => item.key !== criterion.key),
      );
      stopEditing();
    } catch (deleteError) {
      setError(errorMessage(deleteError));
    } finally {
      setPendingKeys((current) =>
        current.filter((key) => key !== criterion.key),
      );
    }
  }

  if (loading) {
    return (
      <section
        aria-live="polite"
        className="libertad-surface rounded-lg p-5 text-sm text-stone-600 sm:p-6"
        role="status"
      >
        Cargando criterios de preparación…
      </section>
    );
  }

  if (error && criteria.length === 0) {
    return (
      <section className="libertad-surface rounded-lg p-5 sm:p-6">
        <p className="text-sm font-semibold text-emerald-800">Hijo</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-stone-950">
          No pudimos cargar tus criterios
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600" role="alert">
          {error}
        </p>
        <button
          className="mt-4 min-h-11 rounded-md border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-900 transition-colors hover:border-emerald-700 hover:text-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          type="button"
          onClick={() => setLoadRevision((current) => current + 1)}
        >
          Reintentar
        </button>
      </section>
    );
  }

  return (
    <section className="libertad-surface overflow-hidden rounded-lg">
      <div className="grid gap-6 border-b border-stone-200 px-5 py-6 sm:px-7 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-end">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-emerald-800">Hijo</p>
          <h2 className="mt-1 text-3xl font-semibold tracking-tight text-stone-950 sm:text-4xl">
            Antes de dar el paso
          </h2>
          <p className="mt-3 max-w-[65ch] text-sm leading-6 text-stone-600">
            No buscamos una perfección imposible. Este umbral se completa
            cuando todos los criterios están razonablemente cumplidos, son
            sostenibles y aparecen en verde.
          </p>
        </div>

        <div
          className={`rounded-lg border px-4 py-4 ${
            progress.ready
              ? "border-emerald-700 bg-emerald-800 text-white"
              : "border-stone-300 bg-stone-50 text-stone-950"
          }`}
        >
          <p
            className={`text-xs font-semibold ${
              progress.ready ? "text-emerald-100" : "text-stone-500"
            }`}
          >
            {progress.ready ? "Umbral completo" : "Preparación en curso"}
          </p>
          <p className="libertad-number mt-1 text-2xl font-semibold">
            {progress.completed} de {progress.total}
          </p>
          <p
            className={`mt-1 text-xs leading-5 ${
              progress.ready ? "text-emerald-50" : "text-stone-600"
            }`}
          >
            {progress.ready
              ? "Todos los criterios están en verde."
              : `${progress.remaining} ${progress.remaining === 1 ? "criterio pendiente" : "criterios pendientes"}.`}
          </p>
        </div>
      </div>

      <div className="px-5 py-5 sm:px-7">
        <div className="flex items-center gap-3">
          <div
            aria-label={`Preparación ${progress.percent}%`}
            aria-valuemax={100}
            aria-valuemin={0}
            aria-valuenow={progress.percent}
            className="h-2 flex-1 overflow-hidden rounded-sm bg-stone-200"
            role="progressbar"
          >
            <div
              className="h-full bg-[var(--positive)] transition-[width] duration-300"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
          <span className="libertad-number w-11 text-right text-sm font-semibold text-stone-700">
            {progress.percent}%
          </span>
        </div>

        {error ? (
          <p
            className="mt-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
            role="alert"
          >
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex justify-end">
          <button
            className="min-h-11 rounded-md border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-900 transition-colors hover:border-emerald-700 hover:text-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 active:translate-y-px"
            type="button"
            onClick={() => {
              stopEditing();
              setAddingCriterion(true);
              setNewDraft(EMPTY_CRITERION_DRAFT);
              setError("");
            }}
          >
            Agregar criterio
          </button>
        </div>

        {addingCriterion ? (
          <div className="mt-4 rounded-lg border border-stone-300 bg-stone-50 p-4 sm:p-5">
            <CriterionEditor
              busy={pendingKeys.some((key) => key.startsWith("custom-"))}
              draft={newDraft}
              title="Nuevo criterio"
              onCancel={() => {
                setAddingCriterion(false);
                setNewDraft(EMPTY_CRITERION_DRAFT);
              }}
              onChange={setNewDraft}
              onSave={() => void addCriterion()}
            />
          </div>
        ) : null}

        <div className="mt-6 grid gap-7 lg:grid-cols-2 lg:gap-x-10">
          {CHILD_READINESS_CATEGORIES.map((category) => {
            const categoryCriteria = criteria.filter(
              (criterion) => criterion.category === category,
            );

            if (categoryCriteria.length === 0) return null;

            return (
              <section aria-labelledby={`child-${category}`} key={category}>
                <h3
                  className="border-b border-stone-300 pb-2 text-sm font-semibold text-stone-950"
                  id={`child-${category}`}
                >
                  {CHILD_READINESS_CATEGORY_LABELS[category]}
                </h3>
                <div className="divide-y divide-stone-200">
                  {categoryCriteria.map((criterion) => {
                    const busy = pendingKeys.includes(criterion.key);

                    return (
                      <article
                        className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 py-4"
                        key={criterion.key}
                      >
                        {editingKey === criterion.key && editDraft ? (
                          <div className="col-span-2 rounded-md bg-stone-50 p-3">
                            <CriterionEditor
                              busy={busy}
                              canDelete={criteria.length > 1}
                              confirmingDelete={
                                confirmingDeleteKey === criterion.key
                              }
                              draft={editDraft}
                              title="Editar criterio"
                              onCancel={stopEditing}
                              onChange={setEditDraft}
                              onDelete={() =>
                                setConfirmingDeleteKey(criterion.key)
                              }
                              onDeleteCancel={() =>
                                setConfirmingDeleteKey(null)
                              }
                              onDeleteConfirm={() =>
                                void removeCriterion(criterion)
                              }
                              onSave={() =>
                                void persistEditedCriterion(criterion)
                              }
                            />
                          </div>
                        ) : (
                          <>
                            <button
                              aria-checked={criterion.completed}
                              aria-label={`${criterion.completed ? "Marcar pendiente" : "Marcar cumplido"}: ${criterion.title}`}
                              className={`mt-0.5 flex size-11 items-center justify-center rounded-md border text-lg font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-wait disabled:opacity-70 ${
                                criterion.completed
                                  ? "border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800"
                                  : "border-stone-300 bg-white text-stone-400 hover:border-emerald-700 hover:text-emerald-800"
                              }`}
                              disabled={busy}
                              role="checkbox"
                              type="button"
                              onClick={() => void toggleCriterion(criterion)}
                            >
                              <span aria-hidden="true">
                                {criterion.completed ? "✓" : "—"}
                              </span>
                            </button>

                            <div className="min-w-0">
                              <p
                                className={`text-sm font-semibold leading-6 ${
                                  criterion.completed
                                    ? "text-emerald-900"
                                    : "text-stone-950"
                                }`}
                              >
                                {criterion.title}
                              </p>
                              <p className="mt-1 text-xs leading-5 text-stone-500">
                                {criterion.description}
                              </p>
                              <div className="mt-2 flex items-center justify-between gap-3">
                                <p
                                  className={`text-xs font-semibold ${
                                    criterion.completed
                                      ? "text-emerald-700"
                                      : "text-stone-500"
                                  }`}
                                >
                                  {busy
                                    ? "Guardando…"
                                    : criterion.completed
                                      ? "Cumplido"
                                      : "Pendiente"}
                                </p>
                                <button
                                  className="min-h-8 rounded-md border border-stone-300 bg-white px-2.5 text-xs font-semibold text-stone-700 transition-colors hover:border-emerald-700 hover:text-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 active:translate-y-px"
                                  type="button"
                                  onClick={() => startEditing(criterion)}
                                >
                                  Editar
                                </button>
                              </div>
                            </div>
                          </>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        <div
          className={`mt-7 rounded-lg border px-4 py-4 sm:px-5 ${
            progress.ready
              ? "border-emerald-700 bg-emerald-50"
              : "border-stone-300 bg-stone-50"
          }`}
          role="status"
        >
          <p
            className={`text-sm font-semibold ${
              progress.ready ? "text-emerald-950" : "text-stone-950"
            }`}
          >
            {progress.ready ? "Preparación completa" : "La decisión sigue en espera"}
          </p>
          <p
            className={`mt-1 text-sm leading-6 ${
              progress.ready ? "text-emerald-900" : "text-stone-600"
            }`}
          >
            {progress.ready
              ? "Todos los puntos están razonablemente cumplidos y son sostenibles: alcanzaron el umbral que definieron antes de decidir tener un hijo."
              : "No alcanza con cumplirlos solo de manera temporal. Antes de tomar la decisión, procuren que no quede ningún criterio pendiente."}
          </p>
          <p className="mt-2 text-xs leading-5 text-stone-500">
            Este seguimiento es personal y no modifica tu dashboard, tus
            transacciones ni tus cálculos financieros.
          </p>
        </div>
      </div>
    </section>
  );
}

function CriterionEditor({
  busy,
  canDelete = false,
  confirmingDelete = false,
  draft,
  title,
  onCancel,
  onChange,
  onDelete,
  onDeleteCancel,
  onDeleteConfirm,
  onSave,
}: {
  busy: boolean;
  canDelete?: boolean;
  confirmingDelete?: boolean;
  draft: CriterionDraft;
  title: string;
  onCancel: () => void;
  onChange: (draft: CriterionDraft) => void;
  onDelete?: () => void;
  onDeleteCancel?: () => void;
  onDeleteConfirm?: () => void;
  onSave: () => void;
}) {
  return (
    <div className="grid gap-3">
      <p className="text-sm font-semibold text-stone-950">{title}</p>

      <label className="grid gap-1.5">
        <span className="text-xs font-semibold text-stone-600">Título</span>
        <input
          autoComplete="off"
          className="libertad-field h-11 rounded-md bg-white px-3 text-sm font-semibold text-stone-950"
          maxLength={180}
          placeholder="Qué tiene que estar cumplido"
          value={draft.title}
          onChange={(event) =>
            onChange({ ...draft, title: event.target.value })
          }
        />
      </label>

      <label className="grid gap-1.5">
        <span className="text-xs font-semibold text-stone-600">
          Descripción
        </span>
        <textarea
          autoComplete="off"
          className="libertad-field min-h-24 resize-y rounded-md bg-white px-3 py-2 text-sm leading-6 text-stone-900"
          maxLength={500}
          placeholder="Cómo sabés que el criterio es sostenible"
          value={draft.description}
          onChange={(event) =>
            onChange({ ...draft, description: event.target.value })
          }
        />
      </label>

      <label className="grid gap-1.5 sm:max-w-xs">
        <span className="text-xs font-semibold text-stone-600">Categoría</span>
        <select
          className="libertad-field h-11 rounded-md bg-white px-3 text-sm font-semibold text-stone-950"
          value={draft.category}
          onChange={(event) =>
            onChange({
              ...draft,
              category: event.target.value as ChildReadinessCategory,
            })
          }
        >
          {CHILD_READINESS_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {CHILD_READINESS_CATEGORY_LABELS[category]}
            </option>
          ))}
        </select>
      </label>

      {confirmingDelete ? (
        <div className="flex flex-col gap-3 rounded-md border border-red-200 bg-red-50 px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs font-semibold text-red-900">
            Este criterio dejará de contar para el umbral.
          </p>
          <div className="flex gap-2">
            <button
              className="min-h-9 rounded-md px-3 text-xs font-semibold text-stone-700 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-700"
              disabled={busy}
              type="button"
              onClick={onDeleteCancel}
            >
              No eliminar
            </button>
            <button
              className="min-h-9 rounded-md bg-red-700 px-3 text-xs font-semibold text-white hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
              disabled={busy}
              type="button"
              onClick={onDeleteConfirm}
            >
              Sí, eliminar
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {onDelete ? (
            <button
              className="mr-auto min-h-9 rounded-md px-3 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:text-stone-400"
              disabled={busy || !canDelete}
              title={canDelete ? undefined : "Debe quedar al menos un criterio"}
              type="button"
              onClick={onDelete}
            >
              Eliminar
            </button>
          ) : null}
          <button
            className="min-h-9 rounded-md px-3 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-700"
            disabled={busy}
            type="button"
            onClick={onCancel}
          >
            Cancelar
          </button>
          <button
            className="min-h-9 rounded-md bg-stone-950 px-3 text-xs font-semibold text-white transition-colors hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            disabled={busy}
            type="button"
            onClick={onSave}
          >
            {busy ? "Guardando…" : "Guardar"}
          </button>
        </div>
      )}
    </div>
  );
}

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "No se pudo guardar el criterio.";
}

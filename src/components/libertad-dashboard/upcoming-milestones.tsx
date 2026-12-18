import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { clampPercent } from "../../lib/finance/fire";
import type {
  MilestoneProgress,
  WealthMilestoneBasis,
  WealthRoadmapAnalysis,
} from "../../lib/finance/types";
import {
  isManualCurrentMilestoneBasis,
  isWealthMilestoneCustomized,
  MAX_WEALTH_MILESTONE_LABEL_LENGTH,
  milestoneValueKindForBasis,
  type WealthMilestoneDraft,
} from "../../lib/finance/wealth-roadmap";
import { inputClass, inputShellClass } from "./form-styles";
import { formatExactCurrencyCode, percentFormatter } from "./formatting";
import { formatRoadmapValue } from "./roadmap-formatting";

export const DASHBOARD_UPCOMING_MILESTONES_LIMIT = 1;

const editLinkClass =
  "inline-flex min-h-11 -my-2 -mr-2 shrink-0 items-center rounded-md px-2 text-xs font-semibold text-emerald-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:text-sm";
const secondaryButtonClass =
  "inline-flex min-h-11 shrink-0 items-center justify-center rounded-md border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-800 transition-colors hover:border-stone-400 hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60";
const primaryButtonClass =
  "inline-flex min-h-11 shrink-0 items-center justify-center rounded-md bg-emerald-800 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60";
const textInputClass =
  "h-full min-w-0 flex-1 bg-transparent text-base font-medium text-stone-950 outline-none placeholder:text-stone-500";
const selectInputClass =
  "h-full min-w-0 flex-1 bg-transparent text-sm font-medium text-stone-950 outline-none sm:text-base";

const basisOptions: readonly { value: WealthMilestoneBasis; label: string }[] = [
  { value: "invested_capital", label: "Capital de inversiones" },
  { value: "net_worth", label: "Patrimonio neto" },
  { value: "bot_operational_capital", label: "Capital del bot" },
  { value: "manual", label: "Manual (USD)" },
  { value: "section8_property_count", label: "Propiedades Section 8" },
  {
    value: "positive_cash_flow_property_count",
    label: "Propiedades con cash flow positivo",
  },
];

export type MilestoneFormValues = {
  label: string;
  basis: WealthMilestoneBasis;
  targetAmount: string;
  currentAmount: string;
};

export function validateMilestoneFormValues(
  values: MilestoneFormValues,
): { ok: true; draft: WealthMilestoneDraft } | { ok: false; error: string } {
  const label = values.label.trim();

  if (!label) {
    return { ok: false, error: "Escribí un nombre para el hito." };
  }

  const targetAmount = parseNumberInput(values.targetAmount);

  if (targetAmount === null || targetAmount <= 0) {
    return { ok: false, error: "Ingresá un objetivo mayor a 0." };
  }

  const valueKind = milestoneValueKindForBasis(values.basis);

  if (valueKind === "properties" && !Number.isInteger(targetAmount)) {
    return { ok: false, error: "Para propiedades, ingresá un objetivo entero." };
  }

  if (isManualCurrentMilestoneBasis(values.basis)) {
    const currentAmount =
      values.currentAmount.trim() === ""
        ? 0
        : parseNumberInput(values.currentAmount);

    if (currentAmount === null || currentAmount < 0) {
      return { ok: false, error: "Ingresá un valor actual igual o mayor a 0." };
    }

    if (valueKind === "properties" && !Number.isInteger(currentAmount)) {
      return {
        ok: false,
        error: "Para propiedades, ingresá una cantidad actual entera.",
      };
    }

    return {
      ok: true,
      draft: {
        label,
        basis: values.basis,
        targetAmount,
        manualCurrentAmount: currentAmount,
      },
    };
  }

  return {
    ok: true,
    draft: {
      label,
      basis: values.basis,
      targetAmount,
    },
  };
}

function parseNumberInput(raw: string) {
  const trimmed = raw.trim();

  if (!trimmed) {
    return null;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

type UpcomingMilestonesProps = {
  roadmap: WealthRoadmapAnalysis;
  onSaveMilestone?: (
    milestoneId: string,
    draft: WealthMilestoneDraft,
  ) => Promise<void> | void;
  onRestoreMilestone?: (milestoneId: string) => Promise<void> | void;
};

export function UpcomingMilestones({
  roadmap,
  onSaveMilestone,
  onRestoreMilestone,
}: UpcomingMilestonesProps) {
  const totalCount = roadmap.milestones.length;
  const activeMilestone = roadmap.milestones.find((item) => !item.isReached);
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);
  const isEditing = Boolean(
    activeMilestone &&
      onSaveMilestone &&
      editingMilestoneId === activeMilestone.milestone.id,
  );
  const editButtonRef = useRef<HTMLButtonElement>(null);

  function closeEditor(restoreFocus = false) {
    setEditingMilestoneId(null);

    if (restoreFocus) {
      queueMicrotask(() => editButtonRef.current?.focus());
    }
  }

  return (
    <section
      aria-labelledby="dashboard-milestones"
      className="libertad-surface rounded-lg px-4 py-3 sm:px-5 sm:py-3.5"
    >
      <div className="flex items-center justify-between gap-4">
        <h2
          id="dashboard-milestones"
          className="text-sm font-semibold text-stone-950"
        >
          Metas de ahorro
        </h2>
        {activeMilestone && onSaveMilestone && !isEditing ? (
          <button
            ref={editButtonRef}
            aria-label={`Editar ${activeMilestone.title}`}
            className={editLinkClass}
            type="button"
            onClick={() => setEditingMilestoneId(activeMilestone.milestone.id)}
          >
            Editar
          </button>
        ) : null}
      </div>

      {isEditing && activeMilestone && onSaveMilestone ? (
        <UpcomingMilestoneEditor
          key={activeMilestone.milestone.id}
          milestone={activeMilestone}
          onCancel={() => closeEditor(true)}
          onRestore={
            onRestoreMilestone &&
            isWealthMilestoneCustomized(activeMilestone.milestone)
              ? async () => {
                  await onRestoreMilestone(activeMilestone.milestone.id);
                  closeEditor(true);
                }
              : undefined
          }
          onSave={async (draft) => {
            await onSaveMilestone(activeMilestone.milestone.id, draft);
            closeEditor(true);
          }}
        />
      ) : activeMilestone ? (
        <UpcomingMilestoneProgress milestone={activeMilestone} />
      ) : totalCount > 0 ? (
        <div className="mt-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
            <p className="text-sm font-medium text-stone-800">
              Todos los hitos alcanzados
            </p>
            <div className="flex items-baseline gap-2.5">
              <span className="libertad-number text-xs text-stone-600">
                {totalCount} / {totalCount}
              </span>
              <span className="libertad-number shrink-0 text-sm font-semibold text-stone-950">
                100%
              </span>
            </div>
          </div>
          <div
            aria-label="Progreso de metas de ahorro"
            aria-valuemax={100}
            aria-valuemin={0}
            aria-valuenow={100}
            aria-valuetext={`100%, ${totalCount} de ${totalCount}`}
            className="libertad-meter mt-1.5 h-2"
            role="progressbar"
          >
            <div className="h-full w-full rounded-full bg-[var(--positive)]" />
          </div>
        </div>
      ) : (
        <p className="mt-1.5 text-sm text-stone-600">Sin metas cargadas.</p>
      )}
    </section>
  );
}

function UpcomingMilestoneProgress({
  milestone,
}: {
  milestone: MilestoneProgress;
}) {
  const clampedPercent = clampPercent(milestone.progressPercentage);
  const rawRounded = Math.round(clampedPercent * 10) / 10;
  const displayPercent = !milestone.isReached && rawRounded >= 100 ? 99.9 : rawRounded;
  const percentLabel = `${percentFormatter.format(displayPercent)}%`;
  const formatUsd = (amount: number) => formatExactCurrencyCode("USD", amount);
  const currentLabel = formatRoadmapValue(
    milestone.currentValue,
    milestone.valueKind,
    formatUsd,
  );
  const targetLabel = formatRoadmapValue(
    milestone.targetValue,
    milestone.valueKind,
    formatUsd,
  );

  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <p className="min-w-0 break-words text-sm font-medium text-stone-800">
          {milestone.title}
        </p>
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <p className="libertad-number break-words text-xs text-stone-600">
            {currentLabel} / {targetLabel}
          </p>
          <p className="libertad-number shrink-0 text-sm font-semibold text-stone-950">
            {percentLabel}
          </p>
        </div>
      </div>

      <div
        aria-label={`Progreso de ${milestone.title}`}
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={displayPercent}
        aria-valuetext={`${percentLabel}, ${currentLabel} de ${targetLabel}`}
        className="libertad-meter mt-1.5 h-2"
        role="progressbar"
      >
        <div
          className="h-full rounded-full bg-[var(--positive)] transition-[width] duration-300"
          style={{
            width: `${clampedPercent}%`,
            minWidth: clampedPercent > 0 && clampedPercent < 1.5 ? "0.375rem" : undefined,
          }}
        />
      </div>
    </div>
  );
}

export function UpcomingMilestoneEditor({
  milestone,
  onSave,
  onCancel,
  onRestore,
}: {
  milestone: MilestoneProgress;
  onSave: (draft: WealthMilestoneDraft) => Promise<void> | void;
  onCancel: () => void;
  onRestore?: () => Promise<void> | void;
}) {
  const [label, setLabel] = useState(milestone.milestone.label);
  const [basis, setBasis] = useState<WealthMilestoneBasis>(milestone.milestone.basis);
  const [targetAmount, setTargetAmount] = useState(
    String(milestone.milestone.targetAmount),
  );
  const [currentAmount, setCurrentAmount] = useState(
    String(milestone.milestone.manualCurrentAmount ?? milestone.currentValue),
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const labelInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    labelInputRef.current?.focus();
  }, []);

  const valueKind = milestoneValueKindForBasis(basis);
  const showCurrentField = isManualCurrentMilestoneBasis(basis);

  function handleBasisChange(nextBasis: WealthMilestoneBasis) {
    const previousKind = milestoneValueKindForBasis(basis);
    const nextKind = milestoneValueKindForBasis(nextBasis);

    setBasis(nextBasis);
    setError("");

    if (previousKind !== nextKind) {
      if (nextKind === "properties") {
        setTargetAmount("1");
      }
      setCurrentAmount("0");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validation = validateMilestoneFormValues({
      label,
      basis,
      targetAmount,
      currentAmount,
    });

    if (!validation.ok) {
      setError(validation.error);
      return;
    }

    setSaving(true);
    setError("");

    try {
      await onSave(validation.draft);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "No se pudo guardar el hito.",
      );
      setSaving(false);
    }
  }

  async function handleRestore() {
    if (!onRestore) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      await onRestore();
    } catch (restoreError) {
      setError(
        restoreError instanceof Error
          ? restoreError.message
          : "No se pudo restaurar el hito.",
      );
      setSaving(false);
    }
  }

  return (
    <form
      aria-label="Editar próximo hito"
      className="mt-4 grid gap-4"
      noValidate
      onSubmit={handleSubmit}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <span className="text-sm font-medium text-stone-700">Nombre</span>
          <div className={inputShellClass}>
            <input
              ref={labelInputRef}
              autoComplete="off"
              className={textInputClass}
              disabled={saving}
              maxLength={MAX_WEALTH_MILESTONE_LABEL_LENGTH}
              name="milestone-label"
              placeholder="Ej.: Primeros US$ 1.000 invertidos"
              type="text"
              value={label}
              onChange={(event) => {
                setLabel(event.target.value);
                if (error) setError("");
              }}
            />
          </div>
        </label>

        <label className="grid gap-1.5">
          <span className="text-sm font-medium text-stone-700">Base</span>
          <div className={inputShellClass}>
            <select
              className={selectInputClass}
              disabled={saving}
              name="milestone-basis"
              value={basis}
              onChange={(event) =>
                handleBasisChange(event.target.value as WealthMilestoneBasis)
              }
            >
              {basisOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </label>

        <label className="grid gap-1.5">
          <span className="text-sm font-medium text-stone-700">Objetivo</span>
          <div className={inputShellClass}>
            {valueKind === "usd" ? (
              <span className="mr-2 text-sm font-semibold text-stone-500">USD</span>
            ) : null}
            <input
              autoComplete="off"
              className={inputClass}
              disabled={saving}
              inputMode={valueKind === "properties" ? "numeric" : "decimal"}
              min={valueKind === "properties" ? "1" : "0.01"}
              name="milestone-target"
              step={valueKind === "properties" ? "1" : "100"}
              type="number"
              value={targetAmount}
              onChange={(event) => {
                setTargetAmount(event.target.value);
                if (error) setError("");
              }}
            />
            {valueKind === "properties" ? (
              <span className="ml-2 text-sm font-medium text-stone-500">
                propiedades
              </span>
            ) : null}
          </div>
        </label>

        {showCurrentField ? (
          <label className="grid gap-1.5">
            <span className="text-sm font-medium text-stone-700">Actual</span>
            <div className={inputShellClass}>
              {valueKind === "usd" ? (
                <span className="mr-2 text-sm font-semibold text-stone-500">USD</span>
              ) : null}
              <input
                autoComplete="off"
                className={inputClass}
                disabled={saving}
                inputMode={valueKind === "properties" ? "numeric" : "decimal"}
                min="0"
                name="milestone-current"
                step={valueKind === "properties" ? "1" : "100"}
                type="number"
                value={currentAmount}
                onChange={(event) => {
                  setCurrentAmount(event.target.value);
                  if (error) setError("");
                }}
              />
              {valueKind === "properties" ? (
                <span className="ml-2 text-sm font-medium text-stone-500">
                  propiedades
                </span>
              ) : null}
            </div>
          </label>
        ) : null}
      </div>

      {basis === "manual" ? (
        <p className="-mt-2 text-xs text-stone-600">
          No modifica tu patrimonio ni tus inversiones.
        </p>
      ) : null}

      {error ? (
        <p className="-mt-1 text-sm font-medium text-red-800" role="alert">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <button className={primaryButtonClass} disabled={saving} type="submit">
          {saving ? "Guardando..." : "Guardar"}
        </button>
        <button
          className={secondaryButtonClass}
          disabled={saving}
          type="button"
          onClick={onCancel}
        >
          Cancelar
        </button>
        {onRestore ? (
          <button
            className="inline-flex min-h-11 items-center rounded-md px-2 text-sm font-medium text-stone-600 underline-offset-4 hover:text-stone-950 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60 sm:ml-auto"
            disabled={saving}
            type="button"
            onClick={handleRestore}
          >
            Restaurar
          </button>
        ) : null}
      </div>
    </form>
  );
}

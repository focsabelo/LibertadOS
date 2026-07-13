import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_2026_ANNUAL_GOALS,
  isAnnualGoalStatus,
  normalizeAnnualGoalProgress,
  type AnnualGoal,
  type AnnualGoalSeed,
  type AnnualGoalStatus,
} from "./annual-goals";
import { normalizeSupabasePersistenceError } from "./supabase-persistence";

export type AnnualGoalPayload = {
  user_id: string;
  goal_key: string;
  year: number;
  title: string;
  deadline_label: string;
  due_date: string | null;
  status: AnnualGoalStatus;
  progress_current: number | null;
  progress_target: number | null;
  progress_unit: string | null;
  sort_order: number;
};

type AnnualGoalRow = {
  id?: unknown;
  user_id?: unknown;
  goal_key?: unknown;
  year?: unknown;
  title?: unknown;
  deadline_label?: unknown;
  due_date?: unknown;
  status?: unknown;
  progress_current?: unknown;
  progress_target?: unknown;
  progress_unit?: unknown;
  sort_order?: unknown;
  created_at?: unknown;
  updated_at?: unknown;
};

export function annualGoalToPayload(
  userId: string,
  goal: AnnualGoal | AnnualGoalSeed,
): AnnualGoalPayload {
  const target = positiveNumber(goal.progressTarget);
  const current =
    target === undefined
      ? undefined
      : normalizeAnnualGoalProgress(goal.progressCurrent ?? 0, target);

  return {
    user_id: userId,
    goal_key: goal.key,
    year: goal.year,
    title: goal.title.trim(),
    deadline_label: goal.deadlineLabel.trim(),
    due_date: goal.dueDate || null,
    status: goal.status,
    progress_current: current ?? null,
    progress_target: target ?? null,
    progress_unit: goal.progressUnit?.trim() || null,
    sort_order: Math.max(0, Math.trunc(goal.sortOrder)),
  };
}

export function annualGoalFromRow(row: AnnualGoalRow): AnnualGoal {
  const id = stringValue(row.id);
  const key = stringValue(row.goal_key);
  const year = integerValue(row.year);
  const title = stringValue(row.title).trim();
  const status = row.status;

  if (!id || !key || year < 2000 || !title || !isAnnualGoalStatus(status)) {
    throw new Error("Supabase devolvio una meta anual invalida.");
  }

  const target = positiveNumber(row.progress_target);
  const rawCurrent = numberValue(row.progress_current);

  return {
    id,
    key,
    year,
    title,
    deadlineLabel: stringValue(row.deadline_label).trim(),
    dueDate: optionalString(row.due_date),
    status,
    progressCurrent:
      target === undefined
        ? undefined
        : normalizeAnnualGoalProgress(rawCurrent ?? 0, target),
    progressTarget: target,
    progressUnit: optionalString(row.progress_unit),
    sortOrder: Math.max(0, integerValue(row.sort_order)),
    createdAt: optionalString(row.created_at),
    updatedAt: optionalString(row.updated_at),
  };
}

export async function loadAnnualGoals(
  supabase: SupabaseClient,
  userId: string,
  year: number,
) {
  const { data, error } = await supabase
    .from("annual_goals")
    .select("*")
    .eq("user_id", userId)
    .eq("year", year)
    .order("sort_order", { ascending: true });

  if (error) throw normalizeSupabasePersistenceError(error);

  return (data ?? []).map((row) => annualGoalFromRow(row));
}

export async function initializeAnnualGoals(
  supabase: SupabaseClient,
  userId: string,
  goals: AnnualGoalSeed[] = DEFAULT_2026_ANNUAL_GOALS,
) {
  const { data, error } = await supabase
    .from("annual_goals")
    .upsert(goals.map((goal) => annualGoalToPayload(userId, goal)), {
      onConflict: "user_id,year,goal_key",
      ignoreDuplicates: true,
    })
    .select("*");

  if (error) throw normalizeSupabasePersistenceError(error);

  return (data ?? [])
    .map((row) => annualGoalFromRow(row))
    .sort((left, right) => left.sortOrder - right.sortOrder);
}

export async function loadOrInitializeAnnualGoals(
  supabase: SupabaseClient,
  userId: string,
  year = 2026,
) {
  const loaded = await loadAnnualGoals(supabase, userId, year);
  if (loaded.length > 0 || year !== 2026) return loaded;

  const initialized = await initializeAnnualGoals(supabase, userId);
  return initialized.length > 0
    ? initialized
    : loadAnnualGoals(supabase, userId, year);
}

export async function saveAnnualGoal(
  supabase: SupabaseClient,
  userId: string,
  goal: AnnualGoal,
) {
  const { data, error } = await supabase
    .from("annual_goals")
    .update(annualGoalToPayload(userId, goal))
    .eq("id", goal.id)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) throw normalizeSupabasePersistenceError(error);
  return annualGoalFromRow(data);
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function optionalString(value: unknown) {
  const normalized = stringValue(value);
  return normalized || undefined;
}

function numberValue(value: unknown) {
  const normalized = Number(value);
  return Number.isFinite(normalized) ? normalized : undefined;
}

function positiveNumber(value: unknown) {
  const normalized = numberValue(value);
  return normalized !== undefined && normalized > 0 ? normalized : undefined;
}

function integerValue(value: unknown) {
  const normalized = numberValue(value);
  return normalized === undefined ? 0 : Math.trunc(normalized);
}

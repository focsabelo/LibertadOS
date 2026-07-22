import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_CHILD_READINESS_CRITERIA,
  isChildReadinessCategory,
  type ChildReadinessCriterion,
  type ChildReadinessCriterionSeed,
} from "./child-readiness";
import { normalizeSupabasePersistenceError } from "./supabase-persistence";

type ChildReadinessRow = {
  criterion_key?: unknown;
  category?: unknown;
  title?: unknown;
  description?: unknown;
  completed?: unknown;
  sort_order?: unknown;
  updated_at?: unknown;
};

export type ChildReadinessPayload = {
  user_id: string;
  criterion_key: string;
  category: ChildReadinessCriterion["category"];
  title: string;
  description: string;
  completed: boolean;
  sort_order: number;
};

export function childReadinessToPayload(
  userId: string,
  criterion: ChildReadinessCriterion | ChildReadinessCriterionSeed,
): ChildReadinessPayload {
  return {
    user_id: userId,
    criterion_key: criterion.key,
    category: criterion.category,
    title: criterion.title.trim(),
    description: criterion.description.trim(),
    completed: "completed" in criterion ? criterion.completed : false,
    sort_order: Math.max(0, Math.trunc(criterion.sortOrder)),
  };
}

export function childReadinessFromRow(
  row: ChildReadinessRow,
): ChildReadinessCriterion {
  const key = stringValue(row.criterion_key);
  const category = row.category;
  const title = stringValue(row.title).trim();
  const description = stringValue(row.description).trim();

  if (!key || !title || !isChildReadinessCategory(category)) {
    throw new Error("Supabase devolvió un criterio de Hijo inválido.");
  }

  return {
    key,
    category,
    title,
    description,
    completed: row.completed === true,
    sortOrder: Math.max(0, integerValue(row.sort_order)),
    updatedAt: optionalString(row.updated_at),
  };
}

export async function loadChildReadinessCriteria(
  supabase: SupabaseClient,
  userId: string,
) {
  const { data, error } = await supabase
    .from("child_readiness_criteria")
    .select("*")
    .eq("user_id", userId)
    .order("sort_order", { ascending: true });

  if (error) throw normalizeSupabasePersistenceError(error);

  return (data ?? []).map((row) => childReadinessFromRow(row));
}

export async function loadOrInitializeChildReadinessCriteria(
  supabase: SupabaseClient,
  userId: string,
) {
  const currentCriteria = await loadChildReadinessCriteria(supabase, userId);

  if (currentCriteria.length > 0) return currentCriteria;

  const { error } = await supabase
    .from("child_readiness_criteria")
    .upsert(
      DEFAULT_CHILD_READINESS_CRITERIA.map((criterion) =>
        childReadinessToPayload(userId, criterion),
      ),
      {
        onConflict: "user_id,criterion_key",
      },
    );

  if (error) throw normalizeSupabasePersistenceError(error);

  return loadChildReadinessCriteria(supabase, userId);
}

export async function saveChildReadinessCriterion(
  supabase: SupabaseClient,
  userId: string,
  criterion: ChildReadinessCriterion,
) {
  const { data, error } = await supabase
    .from("child_readiness_criteria")
    .update(childReadinessToPayload(userId, criterion))
    .eq("user_id", userId)
    .eq("criterion_key", criterion.key)
    .select("*")
    .single();

  if (error) throw normalizeSupabasePersistenceError(error);
  return childReadinessFromRow(data);
}

export async function createChildReadinessCriterion(
  supabase: SupabaseClient,
  userId: string,
  criterion: ChildReadinessCriterion,
) {
  const { data, error } = await supabase
    .from("child_readiness_criteria")
    .insert(childReadinessToPayload(userId, criterion))
    .select("*")
    .single();

  if (error) throw normalizeSupabasePersistenceError(error);
  return childReadinessFromRow(data);
}

export async function deleteChildReadinessCriterion(
  supabase: SupabaseClient,
  userId: string,
  criterionKey: string,
) {
  const { error } = await supabase
    .from("child_readiness_criteria")
    .delete()
    .eq("user_id", userId)
    .eq("criterion_key", criterionKey);

  if (error) throw normalizeSupabasePersistenceError(error);
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function optionalString(value: unknown) {
  const normalized = stringValue(value);
  return normalized || undefined;
}

function integerValue(value: unknown) {
  const normalized = Number(value);
  return Number.isFinite(normalized) ? Math.trunc(normalized) : 0;
}

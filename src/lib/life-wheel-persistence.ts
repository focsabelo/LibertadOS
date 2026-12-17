import type { SupabaseClient } from "@supabase/supabase-js";
import {
  isCompleteLifeWheel,
  isLifeFamily,
  isLifeGoalStatus,
  isSubareaInFamily,
  normalizeLifeWheelAreas,
  type LifeAreaId,
  type LifeGoal,
  type LifeGoalStatus,
  type LifeWheelArea,
} from "./life-wheel";
import { normalizeSupabasePersistenceError } from "./supabase-persistence";

export type LifeWheelAreaPayload = {
  user_id: string;
  family_key: LifeWheelArea["family"];
  area_key: LifeWheelArea["area"];
  status: LifeWheelArea["status"];
  vision: string;
};

export type LifeGoalPayload = {
  user_id: string;
  title: string;
  family_key: LifeGoal["family"];
  area_key: LifeGoal["area"] | null;
  target_date: string | null;
  status: LifeGoalStatus;
  archived: boolean;
};

type LifeGoalRow = {
  id?: unknown;
  title?: unknown;
  family_key?: unknown;
  area_key?: unknown;
  target_date?: unknown;
  status?: unknown;
  archived?: unknown;
  created_at?: unknown;
  updated_at?: unknown;
};

export type NewLifeGoal = Omit<
  LifeGoal,
  "id" | "archived" | "createdAt" | "updatedAt"
>;

export function lifeWheelAreaToPayload(
  userId: string,
  area: LifeWheelArea,
): LifeWheelAreaPayload {
  return {
    user_id: userId,
    family_key: area.family,
    area_key: area.area,
    status: area.status,
    vision: area.vision.trim(),
  };
}

export function lifeGoalToPayload(
  userId: string,
  goal: LifeGoal | (NewLifeGoal & { archived?: boolean }),
): LifeGoalPayload {
  const title = goal.title.trim();

  if (!title) {
    throw new Error("La meta necesita un titulo.");
  }

  if (!isSubareaInFamily(goal.family, goal.area)) {
    throw new Error("La subarea no pertenece a la familia elegida.");
  }

  return {
    user_id: userId,
    title,
    family_key: goal.family,
    area_key: goal.area ?? null,
    target_date: goal.targetDate || null,
    status: goal.status,
    archived: goal.archived ?? false,
  };
}

export function lifeGoalFromRow(row: LifeGoalRow): LifeGoal {
  const id = stringValue(row.id);
  const title = stringValue(row.title).trim();
  const family = row.family_key;
  const areaValue = row.area_key;
  const area = typeof areaValue === "string" ? areaValue : undefined;
  const status = row.status;

  if (
    !id ||
    !title ||
    !isLifeFamily(family) ||
    !isSubareaInFamily(family, area) ||
    !isLifeGoalStatus(status)
  ) {
    throw new Error("Supabase devolvio una meta de vida invalida.");
  }

  return {
    id,
    title,
    family,
    area: area as LifeAreaId | undefined,
    targetDate: optionalString(row.target_date),
    status,
    archived: row.archived === true,
    createdAt: optionalString(row.created_at),
    updatedAt: optionalString(row.updated_at),
  };
}

export async function loadLifeGoals(
  supabase: SupabaseClient,
  userId: string,
): Promise<LifeGoal[]> {
  const result = await supabase
    .from("life_goals")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (result.error) {
    throw normalizeSupabasePersistenceError(result.error);
  }

  return (result.data ?? []).map((row) => lifeGoalFromRow(row));
}

export async function loadLifeWheelData(
  supabase: SupabaseClient,
  userId: string,
) {
  const [areasResult, goalsResult] = await Promise.all([
    supabase
      .from("life_wheel_areas")
      .select("*")
      .eq("user_id", userId),
    supabase
      .from("life_goals")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
  ]);

  if (areasResult.error) {
    throw normalizeSupabasePersistenceError(areasResult.error);
  }

  if (goalsResult.error) {
    throw normalizeSupabasePersistenceError(goalsResult.error);
  }

  const areas = normalizeLifeWheelAreas(areasResult.data);
  const goals = (goalsResult.data ?? []).map((row) => lifeGoalFromRow(row));

  return { areas, goals };
}

export async function initializeLifeWheel(
  supabase: SupabaseClient,
  userId: string,
  areas: LifeWheelArea[],
) {
  if (!isCompleteLifeWheel(areas)) {
    throw new Error("Completa las nueve areas antes de activar la rueda.");
  }

  const { data, error } = await supabase
    .from("life_wheel_areas")
    .upsert(areas.map((area) => lifeWheelAreaToPayload(userId, area)), {
      onConflict: "user_id,family_key,area_key",
    })
    .select("*");

  if (error) {
    throw normalizeSupabasePersistenceError(error);
  }

  const saved = normalizeLifeWheelAreas(data);
  if (!isCompleteLifeWheel(saved)) {
    throw new Error("Supabase no devolvio la rueda completa.");
  }

  return saved;
}

export async function saveLifeWheelArea(
  supabase: SupabaseClient,
  userId: string,
  area: LifeWheelArea,
) {
  const { data, error } = await supabase
    .from("life_wheel_areas")
    .upsert(lifeWheelAreaToPayload(userId, area), {
      onConflict: "user_id,family_key,area_key",
    })
    .select("*")
    .single();

  if (error) {
    throw normalizeSupabasePersistenceError(error);
  }

  const [saved] = normalizeLifeWheelAreas([data]);
  if (!saved) {
    throw new Error("Supabase no devolvio el area guardada.");
  }

  return saved;
}

export async function createLifeGoal(
  supabase: SupabaseClient,
  userId: string,
  goal: NewLifeGoal,
) {
  const { data, error } = await supabase
    .from("life_goals")
    .insert(lifeGoalToPayload(userId, goal))
    .select("*")
    .single();

  if (error) {
    throw normalizeSupabasePersistenceError(error);
  }

  return lifeGoalFromRow(data);
}

export async function saveLifeGoal(
  supabase: SupabaseClient,
  userId: string,
  goal: LifeGoal,
) {
  const { data, error } = await supabase
    .from("life_goals")
    .update(lifeGoalToPayload(userId, goal))
    .eq("id", goal.id)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) {
    throw normalizeSupabasePersistenceError(error);
  }

  return lifeGoalFromRow(data);
}

export async function deleteLifeGoal(
  supabase: SupabaseClient,
  userId: string,
  goalId: string,
) {
  const { error } = await supabase
    .from("life_goals")
    .delete()
    .eq("id", goalId)
    .eq("user_id", userId);

  if (error) {
    throw normalizeSupabasePersistenceError(error);
  }
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function optionalString(value: unknown) {
  const normalized = stringValue(value);
  return normalized || undefined;
}

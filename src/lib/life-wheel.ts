export const LIFE_FAMILIES = [
  {
    id: "relationships",
    label: "Relaciones",
    areas: [
      { id: "love", label: "Amor" },
      { id: "friends", label: "Amigos" },
      { id: "family", label: "Familia" },
    ],
  },
  {
    id: "work",
    label: "Trabajo",
    areas: [
      { id: "growth", label: "Crecimiento" },
      { id: "purpose", label: "Propósito" },
      { id: "money", label: "Dinero" },
    ],
  },
  {
    id: "health",
    label: "Salud",
    areas: [
      { id: "mind", label: "Mente" },
      { id: "body", label: "Cuerpo" },
      { id: "soul", label: "Alma" },
    ],
  },
] as const;

export const LIFE_WHEEL_STATUSES = ["attention", "improving", "good"] as const;
export const LIFE_GOAL_STATUSES = ["pending", "in_progress", "completed"] as const;

export type LifeFamilyId = (typeof LIFE_FAMILIES)[number]["id"];
export type LifeAreaId = (typeof LIFE_FAMILIES)[number]["areas"][number]["id"];
export type LifeAreaStatus = (typeof LIFE_WHEEL_STATUSES)[number];
export type LifeGoalStatus = (typeof LIFE_GOAL_STATUSES)[number];

export type LifeWheelArea = {
  family: LifeFamilyId;
  area: LifeAreaId;
  status: LifeAreaStatus;
  vision: string;
  updatedAt?: string;
};

export type LifeGoal = {
  id: string;
  title: string;
  family: LifeFamilyId;
  area?: LifeAreaId;
  targetDate?: string;
  status: LifeGoalStatus;
  archived: boolean;
  createdAt?: string;
  updatedAt?: string;
};

type LifeWheelAreaRow = {
  family_key?: unknown;
  area_key?: unknown;
  status?: unknown;
  vision?: unknown;
  updated_at?: unknown;
};

export function isLifeFamily(value: unknown): value is LifeFamilyId {
  return LIFE_FAMILIES.some((family) => family.id === value);
}

export function isLifeAreaStatus(value: unknown): value is LifeAreaStatus {
  return LIFE_WHEEL_STATUSES.includes(value as LifeAreaStatus);
}

export function isLifeGoalStatus(value: unknown): value is LifeGoalStatus {
  return LIFE_GOAL_STATUSES.includes(value as LifeGoalStatus);
}

export function isSubareaInFamily(
  familyId: LifeFamilyId,
  areaId?: unknown,
): areaId is LifeAreaId | undefined {
  if (areaId === undefined || areaId === null || areaId === "") {
    return true;
  }

  const family = LIFE_FAMILIES.find((item) => item.id === familyId);
  return family?.areas.some((area) => area.id === areaId) ?? false;
}

export function isCompleteLifeWheel(
  areas: readonly Pick<LifeWheelArea, "family" | "area" | "status">[],
) {
  if (areas.length !== 9) {
    return false;
  }

  const uniqueAreas = new Set<string>();

  for (const area of areas) {
    if (
      !isLifeFamily(area.family) ||
      !isLifeAreaStatus(area.status) ||
      !isSubareaInFamily(area.family, area.area)
    ) {
      return false;
    }

    uniqueAreas.add(`${area.family}:${area.area}`);
  }

  return uniqueAreas.size === 9;
}

export function normalizeLifeWheelAreas(rows: unknown): LifeWheelArea[] {
  if (!Array.isArray(rows)) {
    return [];
  }

  const normalized: LifeWheelArea[] = [];
  const seen = new Set<string>();

  for (const candidate of rows) {
    if (!candidate || typeof candidate !== "object") {
      continue;
    }

    const row = candidate as LifeWheelAreaRow;
    const family = row.family_key;
    const area = row.area_key;
    const status = row.status;

    if (
      !isLifeFamily(family) ||
      !isSubareaInFamily(family, area) ||
      area === undefined ||
      !isLifeAreaStatus(status)
    ) {
      continue;
    }

    const key = `${family}:${area}`;
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    normalized.push({
      family,
      area,
      status,
      vision: typeof row.vision === "string" ? row.vision.trim() : "",
      updatedAt:
        typeof row.updated_at === "string" ? row.updated_at : undefined,
    });
  }

  return normalized;
}

export function lifeFamilyLabel(familyId: LifeFamilyId) {
  return LIFE_FAMILIES.find((family) => family.id === familyId)?.label ?? familyId;
}

export function lifeAreaLabel(familyId: LifeFamilyId, areaId: LifeAreaId) {
  return (
    LIFE_FAMILIES.find((family) => family.id === familyId)?.areas.find(
      (area) => area.id === areaId,
    )?.label ?? areaId
  );
}

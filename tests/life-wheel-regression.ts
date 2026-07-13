import {
  LIFE_FAMILIES,
  LIFE_WHEEL_STATUSES,
  isCompleteLifeWheel,
  isLifeAreaStatus,
  isSubareaInFamily,
  normalizeLifeWheelAreas,
  type LifeWheelArea,
} from "../src/lib/life-wheel";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
}

assertEqual(LIFE_FAMILIES.length, 3, "the wheel has three families");
assertEqual(
  LIFE_FAMILIES.reduce((total, family) => total + family.areas.length, 0),
  9,
  "the wheel has exactly nine areas",
);
assertEqual(LIFE_WHEEL_STATUSES.length, 3, "the wheel has three statuses");

assert(isLifeAreaStatus("attention"), "attention is a valid status");
assert(isLifeAreaStatus("improving"), "improving is a valid status");
assert(isLifeAreaStatus("good"), "good is a valid status");
assert(!isLifeAreaStatus("unrated"), "unrated is never a persisted status");

const completeAreas: LifeWheelArea[] = [];
LIFE_FAMILIES.forEach((family) => {
  family.areas.forEach((area, index) => {
    completeAreas.push({
      family: family.id,
      area: area.id,
      status: LIFE_WHEEL_STATUSES[index % LIFE_WHEEL_STATUSES.length],
      vision: area.id === "family" ? "Tener cerca a mis seres queridos." : "",
    });
  });
});

assert(isCompleteLifeWheel(completeAreas), "nine valid unique areas activate the wheel");
assert(
  !isCompleteLifeWheel(completeAreas.slice(0, 8)),
  "an incomplete wheel cannot activate",
);
assert(
  !isCompleteLifeWheel([...completeAreas.slice(0, 8), completeAreas[0]]),
  "a duplicated area cannot replace a missing area",
);

assert(isSubareaInFamily("relationships", "family"), "family belongs to relationships");
assert(!isSubareaInFamily("health", "family"), "family does not belong to health");
assert(isSubareaInFamily("work", undefined), "a goal may omit its subarea");

const normalized = normalizeLifeWheelAreas([
  {
    family_key: "relationships",
    area_key: "family",
    status: "good",
    vision: "  Tener cerca a mi familia.  ",
    updated_at: "2026-07-06T12:00:00.000Z",
  },
  {
    family_key: "health",
    area_key: "family",
    status: "good",
    vision: "dato incoherente",
  },
  {
    family_key: "work",
    area_key: "purpose",
    status: "unrated",
    vision: "estado invalido",
  },
]);

assertEqual(normalized.length, 1, "invalid database rows are ignored");
assertEqual(normalized[0]?.vision, "Tener cerca a mi familia.", "vision text is trimmed");

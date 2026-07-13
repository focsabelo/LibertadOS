import {
  lifeGoalFromRow,
  lifeGoalToPayload,
  lifeWheelAreaToPayload,
} from "../src/lib/life-wheel-persistence";
import type { LifeGoal, LifeWheelArea } from "../src/lib/life-wheel";
import { readFileSync } from "node:fs";

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
}

const migrationSource = readFileSync(
  "supabase/migrations/20260706120000_create_life_wheel.sql",
  "utf8",
);

assertEqual(
  migrationSource.includes("alter table public.life_wheel_areas enable row level security") &&
    migrationSource.includes("alter table public.life_goals enable row level security"),
  true,
  "both private tables enable RLS",
);
assertEqual(
  (migrationSource.match(/auth\.uid\(\) = user_id/g) ?? []).length >= 8,
  true,
  "every CRUD policy is scoped to the authenticated user",
);
assertEqual(
  migrationSource.includes("family_key = 'health' and area_key in ('mind', 'body', 'soul')"),
  true,
  "database constraints protect family and area coherence",
);

const area: LifeWheelArea = {
  family: "relationships",
  area: "family",
  status: "good",
  vision: "  Tener a mis seres queridos cerca.  ",
};
const areaPayload = lifeWheelAreaToPayload("user-1", area);

assertEqual(areaPayload.user_id, "user-1", "area payload keeps the owner");
assertEqual(areaPayload.family_key, "relationships", "area payload keeps its family");
assertEqual(areaPayload.area_key, "family", "area payload keeps its key");
assertEqual(areaPayload.vision, "Tener a mis seres queridos cerca.", "area vision is trimmed");

const goal: LifeGoal = {
  id: "goal-1",
  title: "  Organizar un encuentro familiar  ",
  family: "relationships",
  area: "family",
  targetDate: "2026-12-20",
  status: "in_progress",
  archived: false,
};
const goalPayload = lifeGoalToPayload("user-1", goal);

assertEqual(goalPayload.title, "Organizar un encuentro familiar", "goal title is trimmed");
assertEqual(goalPayload.area_key, "family", "goal payload keeps an optional area");
assertEqual(goalPayload.target_date, "2026-12-20", "goal payload keeps an optional date");

const parsedGoal = lifeGoalFromRow({
  id: "goal-2",
  title: "Cuidar mi descanso",
  family_key: "health",
  area_key: "mind",
  target_date: null,
  status: "completed",
  archived: true,
  created_at: "2026-07-01T10:00:00.000Z",
  updated_at: "2026-07-06T10:00:00.000Z",
});

assertEqual(parsedGoal.family, "health", "database family is normalized");
assertEqual(parsedGoal.area, "mind", "database area is normalized");
assertEqual(parsedGoal.targetDate, undefined, "a null date stays absent");
assertEqual(parsedGoal.status, "completed", "database status is normalized");
assertEqual(parsedGoal.archived, true, "archive state is preserved");

let invalidGoalRejected = false;
try {
  lifeGoalFromRow({
    id: "goal-3",
    title: "Dato roto",
    family_key: "work",
    area_key: "mind",
    status: "pending",
  });
} catch {
  invalidGoalRejected = true;
}

assertEqual(invalidGoalRejected, true, "incoherent family and area data is rejected");

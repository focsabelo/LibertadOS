import {
  DEFAULT_2026_ANNUAL_GOALS,
  isAnnualGoalStatus,
  normalizeAnnualGoalProgress,
} from "../src/lib/annual-goals";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
}

assertEqual(DEFAULT_2026_ANNUAL_GOALS.length, 6, "2026 starts with six confirmed goals");
assert(
  DEFAULT_2026_ANNUAL_GOALS.every((goal) => goal.year === 2026),
  "every seeded goal belongs to 2026",
);

const completedKeys = DEFAULT_2026_ANNUAL_GOALS
  .filter((goal) => goal.status === "completed")
  .map((goal) => goal.key)
  .sort();

assertEqual(
  completedKeys.join(","),
  "pilot-course,relationship",
  "the two checked goals start completed",
);

const botGoal = DEFAULT_2026_ANNUAL_GOALS.find((goal) => goal.key === "bot-ms");
assert(botGoal, "the bot goal is seeded");
assertEqual(botGoal.status, "in_progress", "the bot goal starts in progress");
assertEqual(botGoal.progressCurrent, 2_000, "the bot goal preserves current USD progress");
assertEqual(botGoal.progressTarget, 5_000, "the bot goal preserves the USD target");
assertEqual(botGoal.progressUnit, "USD", "the bot progress keeps its currency label");

assert(isAnnualGoalStatus("in_progress"), "in progress is a valid annual status");
assert(isAnnualGoalStatus("completed"), "completed is a valid annual status");
assert(!isAnnualGoalStatus("pending"), "annual goals do not use a pending status");

assertEqual(normalizeAnnualGoalProgress(-20, 5_000), 0, "progress cannot be negative");
assertEqual(normalizeAnnualGoalProgress(6_000, 5_000), 5_000, "progress cannot exceed target");
assertEqual(normalizeAnnualGoalProgress(2_500.7, 5_000), 2_500.7, "valid progress is preserved");

import type { SupabaseClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import {
  annualGoalFromRow,
  annualGoalToPayload,
  initializeAnnualGoals,
} from "../src/lib/annual-goals-persistence";
import { DEFAULT_2026_ANNUAL_GOALS } from "../src/lib/annual-goals";

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
}

const migrationSource = readFileSync(
  "supabase/migrations/20260706130000_create_annual_goals.sql",
  "utf8",
);

assertEqual(
  migrationSource.includes("alter table public.annual_goals enable row level security"),
  true,
  "annual goals enable RLS",
);
assertEqual(
  (migrationSource.match(/auth\.uid\(\) = user_id/g) ?? []).length >= 4,
  true,
  "annual goal policies stay scoped to the authenticated user",
);
assertEqual(
  migrationSource.includes("unique (user_id, year, goal_key)"),
  true,
  "database identity prevents duplicate annual goals",
);

const payload = annualGoalToPayload("user-1", DEFAULT_2026_ANNUAL_GOALS[0]);

assertEqual(payload.user_id, "user-1", "annual goal payload keeps its owner");
assertEqual(payload.year, 2026, "annual goal payload keeps its year");
assertEqual(payload.goal_key, "bot-ms", "annual goal payload keeps its stable key");
assertEqual(payload.progress_current, 2_000, "annual goal payload keeps current progress");
assertEqual(payload.progress_target, 5_000, "annual goal payload keeps target progress");

const parsed = annualGoalFromRow({
  id: "goal-1",
  ...payload,
  created_at: "2026-07-06T12:00:00.000Z",
  updated_at: "2026-07-06T12:00:00.000Z",
});

assertEqual(parsed.key, "bot-ms", "database row restores the stable key");
assertEqual(parsed.status, "in_progress", "database row restores status");
assertEqual(parsed.progressUnit, "USD", "database row restores progress unit");

type UpsertCall = {
  rows: unknown[];
  options: { onConflict?: string; ignoreDuplicates?: boolean };
};

function createInitializationSupabase() {
  const calls: UpsertCall[] = [];
  return {
    calls,
    client: {
      from(table: string) {
        if (table !== "annual_goals") throw new Error("unexpected table");
        return {
          upsert(rows: unknown[], options: UpsertCall["options"]) {
            calls.push({ rows, options });
            return {
              select() {
                return Promise.resolve({
                  data: (rows as Record<string, unknown>[]).map((row, index) => ({
                    id: `goal-${index + 1}`,
                    ...row,
                  })),
                  error: null,
                });
              },
            };
          },
        };
      },
    } as unknown as SupabaseClient,
  };
}

async function runAsyncCases() {
  const supabase = createInitializationSupabase();
  const initialized = await initializeAnnualGoals(supabase.client, "user-1");

  assertEqual(initialized.length, 6, "initialization persists the six 2026 goals");
  assertEqual(supabase.calls.length, 1, "initialization uses one bulk request");
  assertEqual(
    supabase.calls[0]?.options.onConflict,
    "user_id,year,goal_key",
    "stable identity protects goals from duplication",
  );
  assertEqual(
    supabase.calls[0]?.options.ignoreDuplicates,
    true,
    "initialization never overwrites existing progress or status",
  );
}

runAsyncCases().catch((error) => {
  throw error;
});

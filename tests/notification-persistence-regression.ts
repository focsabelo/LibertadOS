import { existsSync, readFileSync } from "node:fs";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  type NotificationPreferences,
} from "../src/lib/notification-reminders";
import {
  notificationPreferencesFromRow,
  notificationPreferencesToRow,
  notificationResolutionToRow,
  pushSubscriptionToRow,
} from "../src/lib/notification-persistence";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${String(expected)}, received ${String(actual)}`);
  }
}

const userId = "00000000-0000-4000-8000-000000000001";
const preferences: NotificationPreferences = {
  ...DEFAULT_NOTIFICATION_PREFERENCES,
  enabled: true,
  savingsGoalsEnabled: false,
};
const preferenceRow = notificationPreferencesToRow(userId, preferences);

assertEqual(preferenceRow.user_id, userId, "preference rows keep their owner");
assertEqual(preferenceRow.notification_hour, 12, "preference rows keep noon");
assertEqual(preferenceRow.contribution_day, 10, "preference rows keep contribution day");
assertEqual(preferenceRow.savings_goals_enabled, false, "category switches persist");

const restoredPreferences = notificationPreferencesFromRow(preferenceRow);
assertEqual(restoredPreferences.enabled, true, "enabled preference restores");
assertEqual(restoredPreferences.timezone, "America/Montevideo", "timezone restores");
assertEqual(restoredPreferences.staleAfterDays, 30, "stale threshold restores");
assertEqual(restoredPreferences.portfolioFrequencyMonths, 3, "quarterly frequency restores");

const normalizedPreferences = notificationPreferencesFromRow({
  timezone: "",
  notification_hour: 99,
  contribution_day: -1,
  savings_day: 0,
  stale_after_days: 0,
  portfolio_frequency_months: 0,
});

assertEqual(normalizedPreferences.notificationHour, 12, "invalid hours use defaults");
assertEqual(normalizedPreferences.contributionDay, 10, "invalid contribution days use defaults");
assertEqual(normalizedPreferences.timezone, "America/Montevideo", "blank timezone uses default");

const subscriptionRow = pushSubscriptionToRow(userId, {
  endpoint: "https://push.example/subscription",
  p256dh: "public-key",
  auth: "auth-secret",
  userAgent: "Mobile Safari",
  deviceLabel: "iPhone",
});

assertEqual(subscriptionRow.user_id, userId, "subscription rows keep their owner");
assertEqual(subscriptionRow.p256dh, "public-key", "subscription encryption key persists");
assertEqual(subscriptionRow.is_active, true, "new subscriptions are active");

const resolutionRow = notificationResolutionToRow(userId, {
  reminderType: "portfolio_review",
  entityKey: "portfolio",
  periodKey: "2026-Q3",
  resolvedAt: "2026-07-21T15:00:00.000Z",
});

assertEqual(resolutionRow.reminder_type, "portfolio_review", "resolution type persists");
assertEqual(resolutionRow.period_key, "2026-Q3", "resolution period persists");

const migrationPath =
  "supabase/migrations/20260721130000_create_push_notifications.sql";
assert(existsSync(migrationPath), "the push notification migration should exist");
const migrationSource = readFileSync(migrationPath, "utf8");

assert(
  migrationSource.includes("create extension if not exists pg_cron;") &&
    migrationSource.includes(
      "create extension if not exists pg_net with schema extensions;",
    ),
  "Cron uses its own schema while pg_net uses the extensions schema",
);

for (const table of [
  "push_subscriptions",
  "notification_preferences",
  "notification_resolutions",
  "notification_deliveries",
]) {
  assert(
    migrationSource.includes(`create table public.${table}`),
    `migration creates ${table}`,
  );
  assert(
    migrationSource.includes(`alter table public.${table} enable row level security`),
    `${table} enables RLS`,
  );
}

assert(
  /alter table public\.fixed_monthly_expenses\s+add column if not exists due_day/.test(
    migrationSource,
  ),
  "the migration stores an optional monthly due day",
);
assert(
  migrationSource.includes("check (due_day between 1 and 31)"),
  "the due day is constrained",
);
assert(
  migrationSource.includes("unique (user_id, endpoint)"),
  "one endpoint is unique per user",
);
assert(
  migrationSource.includes(
    "unique (user_id, reminder_type, entity_key, period_key)",
  ),
  "manual resolutions are idempotent",
);
assert(
  migrationSource.includes("auth.uid() = user_id"),
  "private notification rows stay scoped to the authenticated user",
);
assert(
  migrationSource.includes("libertad-push-reminders") &&
    migrationSource.includes("5 * * * *") &&
    migrationSource.includes("x-cron-secret"),
  "the migration schedules an hourly authenticated reminder invocation",
);

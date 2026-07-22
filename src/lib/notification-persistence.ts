import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NOTIFICATION_REMINDER_TYPES,
  type NotificationPreferences,
  type NotificationReminder,
  type NotificationReminderType,
  type NotificationResolution,
  type NotificationSnapshot,
} from "./notification-reminders.ts";

type JsonRecord = Record<string, unknown>;

export type PushSubscriptionInput = {
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent: string;
  deviceLabel: string;
};

export type PushSubscriptionRecord = PushSubscriptionInput & {
  id: string;
  userId: string;
  active: boolean;
  lastSeenAt?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type NotificationDeliveryRecord = {
  id: string;
  subscriptionId: string;
  reminderKey: string;
  deliveryDate: string;
  status: "sending" | "sent" | "failed";
  attemptedAt: string;
  deliveredAt?: string;
  httpStatus?: number;
  errorCode?: string;
};

export function notificationPreferencesToRow(
  userId: string,
  preferences: NotificationPreferences,
) {
  return {
    user_id: userId,
    enabled: preferences.enabled,
    timezone: preferences.timezone,
    notification_hour: preferences.notificationHour,
    uncategorized_movements_enabled:
      preferences.uncategorizedMovementsEnabled,
    fixed_expense_due_enabled: preferences.fixedExpenseDueEnabled,
    investment_contribution_enabled:
      preferences.investmentContributionEnabled,
    savings_goals_enabled: preferences.savingsGoalsEnabled,
    stale_data_enabled: preferences.staleDataEnabled,
    portfolio_review_enabled: preferences.portfolioReviewEnabled,
    contribution_day: preferences.contributionDay,
    savings_day: preferences.savingsDay,
    stale_after_days: preferences.staleAfterDays,
    portfolio_frequency_months: preferences.portfolioFrequencyMonths,
  };
}

export function notificationPreferencesFromRow(
  row: JsonRecord,
): NotificationPreferences {
  const defaults = DEFAULT_NOTIFICATION_PREFERENCES;

  return {
    enabled: booleanValue(row.enabled, defaults.enabled),
    timezone: stringValue(row.timezone) || defaults.timezone,
    notificationHour: integerInRange(
      row.notification_hour,
      0,
      23,
      defaults.notificationHour,
    ),
    uncategorizedMovementsEnabled: booleanValue(
      row.uncategorized_movements_enabled,
      defaults.uncategorizedMovementsEnabled,
    ),
    fixedExpenseDueEnabled: booleanValue(
      row.fixed_expense_due_enabled,
      defaults.fixedExpenseDueEnabled,
    ),
    investmentContributionEnabled: booleanValue(
      row.investment_contribution_enabled,
      defaults.investmentContributionEnabled,
    ),
    savingsGoalsEnabled: booleanValue(
      row.savings_goals_enabled,
      defaults.savingsGoalsEnabled,
    ),
    staleDataEnabled: booleanValue(
      row.stale_data_enabled,
      defaults.staleDataEnabled,
    ),
    portfolioReviewEnabled: booleanValue(
      row.portfolio_review_enabled,
      defaults.portfolioReviewEnabled,
    ),
    contributionDay: integerInRange(
      row.contribution_day,
      1,
      31,
      defaults.contributionDay,
    ),
    savingsDay: integerInRange(
      row.savings_day,
      1,
      31,
      defaults.savingsDay,
    ),
    staleAfterDays: integerInRange(
      row.stale_after_days,
      1,
      365,
      defaults.staleAfterDays,
    ),
    portfolioFrequencyMonths: [1, 3, 6, 12].includes(
      Number(row.portfolio_frequency_months),
    )
      ? Number(row.portfolio_frequency_months)
      : defaults.portfolioFrequencyMonths,
  };
}

export function pushSubscriptionToRow(
  userId: string,
  subscription: PushSubscriptionInput,
) {
  return {
    user_id: userId,
    endpoint: subscription.endpoint,
    p256dh: subscription.p256dh,
    auth: subscription.auth,
    user_agent: subscription.userAgent,
    device_label: subscription.deviceLabel,
    is_active: true,
    last_seen_at: new Date().toISOString(),
  };
}

export function pushSubscriptionFromRow(row: JsonRecord): PushSubscriptionRecord {
  return {
    id: stringValue(row.id),
    userId: stringValue(row.user_id),
    endpoint: stringValue(row.endpoint),
    p256dh: stringValue(row.p256dh),
    auth: stringValue(row.auth),
    userAgent: stringValue(row.user_agent),
    deviceLabel: stringValue(row.device_label),
    active: booleanValue(row.is_active, true),
    lastSeenAt: optionalString(row.last_seen_at),
    createdAt: optionalString(row.created_at),
    updatedAt: optionalString(row.updated_at),
  };
}

export function notificationResolutionToRow(
  userId: string,
  resolution: NotificationResolution,
) {
  return {
    user_id: userId,
    reminder_type: resolution.reminderType,
    entity_key: resolution.entityKey,
    period_key: resolution.periodKey,
    resolved_at: resolution.resolvedAt,
  };
}

export function notificationResolutionFromRow(
  row: JsonRecord,
): NotificationResolution | undefined {
  const reminderType = stringValue(row.reminder_type);
  if (!isNotificationReminderType(reminderType)) return undefined;

  return {
    reminderType,
    entityKey: stringValue(row.entity_key),
    periodKey: stringValue(row.period_key),
    resolvedAt: stringValue(row.resolved_at),
  };
}

export async function loadNotificationPreferences(
  supabase: SupabaseClient,
  userId: string,
) {
  const { data, error } = await supabase
    .from("notification_preferences")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw normalizeSupabasePersistenceError(error);
  return data
    ? notificationPreferencesFromRow(data as JsonRecord)
    : DEFAULT_NOTIFICATION_PREFERENCES;
}

export async function loadEnabledNotificationPreferences(
  supabase: SupabaseClient,
) {
  const { data, error } = await supabase
    .from("notification_preferences")
    .select("*")
    .eq("enabled", true);

  if (error) throw normalizeSupabasePersistenceError(error);

  return (data ?? []).map((row) => ({
    userId: stringValue((row as JsonRecord).user_id),
    preferences: notificationPreferencesFromRow(row as JsonRecord),
  }));
}

export async function saveNotificationPreferences(
  supabase: SupabaseClient,
  userId: string,
  preferences: NotificationPreferences,
) {
  const { data, error } = await supabase
    .from("notification_preferences")
    .upsert(notificationPreferencesToRow(userId, preferences), {
      onConflict: "user_id",
    })
    .select("*")
    .single();

  if (error) throw normalizeSupabasePersistenceError(error);
  return notificationPreferencesFromRow(data as JsonRecord);
}

export async function loadNotificationSnapshot(
  supabase: SupabaseClient,
  userId: string,
): Promise<NotificationSnapshot> {
  const [
    notes,
    fixedExpenses,
    transactions,
    annualGoals,
    resolutions,
    settings,
    portfolio,
    bot,
  ] = await Promise.all([
    supabase
      .from("financial_notes")
      .select("id, analysis, confirmed_transaction_ids")
      .eq("user_id", userId),
    supabase
      .from("fixed_monthly_expenses")
      .select("id, name, is_active, due_day, created_at, updated_at")
      .eq("user_id", userId),
    supabase
      .from("confirmed_transactions")
      .select("id, type, date, confirmed_at")
      .eq("user_id", userId),
    supabase
      .from("annual_goals")
      .select("id, title, status, progress_target, progress_unit, updated_at")
      .eq("user_id", userId),
    supabase
      .from("notification_resolutions")
      .select("reminder_type, entity_key, period_key, resolved_at")
      .eq("user_id", userId),
    supabase
      .from("dashboard_settings")
      .select("updated_at")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("target_portfolios")
      .select("updated_at")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("bot_opera24hs_investments")
      .select("updated_at")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  throwFirstError(
    notes.error,
    fixedExpenses.error,
    transactions.error,
    annualGoals.error,
    resolutions.error,
    settings.error,
    portfolio.error,
    bot.error,
  );

  return {
    notes: (notes.data ?? []).map((row) => {
      const record = row as JsonRecord;
      return {
        id: stringValue(record.id),
        analysis: Array.isArray(record.analysis)
          ? (record.analysis as JsonRecord[]).map((item) => ({
              intent: optionalString(item.intent),
              ignored: Boolean(item.ignored),
              category: optionalString(item.category),
            }))
          : [],
        confirmedTransactionIds: stringArray(record.confirmed_transaction_ids),
      };
    }),
    fixedExpenses: (fixedExpenses.data ?? []).map((row) => {
      const record = row as JsonRecord;
      return {
        id: stringValue(record.id),
        name: stringValue(record.name),
        active: Boolean(record.is_active),
        dueDay: optionalInteger(record.due_day, 1, 31),
        createdAt: optionalString(record.created_at),
        updatedAt: optionalString(record.updated_at),
      };
    }),
    transactions: (transactions.data ?? []).map((row) => {
      const record = row as JsonRecord;
      return {
        id: stringValue(record.id),
        type: stringValue(record.type),
        date: optionalString(record.date),
        confirmedAt: optionalString(record.confirmed_at),
      };
    }),
    annualGoals: (annualGoals.data ?? []).map((row) => {
      const record = row as JsonRecord;
      return {
        id: stringValue(record.id),
        title: stringValue(record.title),
        status: stringValue(record.status),
        progressTarget: optionalPositiveNumber(record.progress_target),
        progressUnit: optionalString(record.progress_unit),
        updatedAt: optionalString(record.updated_at),
      };
    }),
    resolutions: (resolutions.data ?? [])
      .map((row) => notificationResolutionFromRow(row as JsonRecord))
      .filter((value): value is NotificationResolution => Boolean(value)),
    sourceTimestamps: {
      dashboardSettingsUpdatedAt: optionalString(
        (settings.data as JsonRecord | null)?.updated_at,
      ),
      targetPortfolioUpdatedAt: optionalString(
        (portfolio.data as JsonRecord | null)?.updated_at,
      ),
      botInvestmentUpdatedAt: optionalString(
        (bot.data as JsonRecord | null)?.updated_at,
      ),
    },
  };
}

export async function loadActivePushSubscriptions(
  supabase: SupabaseClient,
  userId: string,
) {
  const { data, error } = await supabase
    .from("push_subscriptions")
    .select("*")
    .eq("user_id", userId)
    .eq("is_active", true);

  if (error) throw normalizeSupabasePersistenceError(error);
  return (data ?? []).map((row) => pushSubscriptionFromRow(row as JsonRecord));
}

export async function savePushSubscription(
  supabase: SupabaseClient,
  userId: string,
  subscription: PushSubscriptionInput,
) {
  const { data, error } = await supabase
    .from("push_subscriptions")
    .upsert(pushSubscriptionToRow(userId, subscription), {
      onConflict: "user_id,endpoint",
    })
    .select("*")
    .single();

  if (error) throw normalizeSupabasePersistenceError(error);
  return pushSubscriptionFromRow(data as JsonRecord);
}

export async function removePushSubscription(
  supabase: SupabaseClient,
  userId: string,
  endpoint: string,
) {
  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("user_id", userId)
    .eq("endpoint", endpoint);

  if (error) throw normalizeSupabasePersistenceError(error);
}

export async function deactivatePushSubscription(
  supabase: SupabaseClient,
  subscriptionId: string,
) {
  const { error } = await supabase
    .from("push_subscriptions")
    .update({ is_active: false })
    .eq("id", subscriptionId);

  if (error) throw normalizeSupabasePersistenceError(error);
}

export async function resolveNotificationReminder(
  supabase: SupabaseClient,
  userId: string,
  reminder: Pick<
    NotificationReminder,
    "type" | "entityKey" | "periodKey"
  >,
) {
  const resolution: NotificationResolution = {
    reminderType: reminder.type,
    entityKey: reminder.entityKey,
    periodKey: reminder.periodKey,
    resolvedAt: new Date().toISOString(),
  };
  const { error } = await supabase.from("notification_resolutions").upsert(
    notificationResolutionToRow(userId, resolution),
    { onConflict: "user_id,reminder_type,entity_key,period_key" },
  );

  if (error) throw normalizeSupabasePersistenceError(error);
  return resolution;
}

export async function loadNotificationDeliveries(
  supabase: SupabaseClient,
  userId: string,
  since: string,
) {
  const { data, error } = await supabase
    .from("notification_deliveries")
    .select(
      "id, subscription_id, reminder_key, delivery_date, status, attempted_at, delivered_at, http_status, error_code",
    )
    .eq("user_id", userId)
    .gte("attempted_at", since);

  if (error) throw normalizeSupabasePersistenceError(error);
  return (data ?? []).map((row) => deliveryFromRow(row as JsonRecord));
}

export async function claimNotificationDelivery(
  supabase: SupabaseClient,
  input: {
    userId: string;
    subscriptionId: string;
    reminderKey: string;
    deliveryDate: string;
  },
) {
  const { data, error } = await supabase
    .from("notification_deliveries")
    .upsert(
      {
        user_id: input.userId,
        subscription_id: input.subscriptionId,
        reminder_key: input.reminderKey,
        delivery_date: input.deliveryDate,
        status: "sending",
        attempted_at: new Date().toISOString(),
        delivered_at: null,
        http_status: null,
        error_code: null,
      },
      { onConflict: "subscription_id,reminder_key,delivery_date" },
    )
    .select("id")
    .single();

  if (error) throw normalizeSupabasePersistenceError(error);
  return stringValue((data as JsonRecord).id);
}

export async function completeNotificationDelivery(
  supabase: SupabaseClient,
  deliveryId: string,
  result: {
    status: "sent" | "failed";
    httpStatus?: number;
    errorCode?: string;
  },
) {
  const { error } = await supabase
    .from("notification_deliveries")
    .update({
      status: result.status,
      delivered_at: result.status === "sent" ? new Date().toISOString() : null,
      http_status: result.httpStatus ?? null,
      error_code: result.errorCode ?? null,
    })
    .eq("id", deliveryId);

  if (error) throw normalizeSupabasePersistenceError(error);
}

export function latestSuccessfulDeliveryAt(
  deliveries: NotificationDeliveryRecord[],
  subscriptionId: string,
  reminderKey: string,
) {
  return deliveries
    .filter(
      (delivery) =>
        delivery.subscriptionId === subscriptionId &&
        delivery.reminderKey === reminderKey &&
        delivery.status === "sent" &&
        delivery.deliveredAt,
    )
    .map((delivery) => delivery.deliveredAt as string)
    .sort()
    .at(-1);
}

function deliveryFromRow(row: JsonRecord): NotificationDeliveryRecord {
  const status = stringValue(row.status);

  return {
    id: stringValue(row.id),
    subscriptionId: stringValue(row.subscription_id),
    reminderKey: stringValue(row.reminder_key),
    deliveryDate: stringValue(row.delivery_date),
    status:
      status === "sent" || status === "failed" || status === "sending"
        ? status
        : "failed",
    attemptedAt: stringValue(row.attempted_at),
    deliveredAt: optionalString(row.delivered_at),
    httpStatus: optionalInteger(row.http_status, 100, 599),
    errorCode: optionalString(row.error_code),
  };
}

function throwFirstError(...errors: unknown[]) {
  const error = errors.find(Boolean);
  if (error) throw normalizeSupabasePersistenceError(error);
}

function normalizeSupabasePersistenceError(error: unknown) {
  if (error instanceof Error) return error;

  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    const detail = [record.message, record.details, record.hint]
      .filter((value): value is string => typeof value === "string")
      .join(" ");

    if (detail) return new Error(detail);
  }

  return new Error("No se pudo sincronizar la configuracion de notificaciones.");
}

function isNotificationReminderType(
  value: string,
): value is NotificationReminderType {
  return NOTIFICATION_REMINDER_TYPES.includes(
    value as NotificationReminderType,
  );
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function optionalString(value: unknown) {
  const normalized = stringValue(value);
  return normalized || undefined;
}

function stringArray(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function booleanValue(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function integerInRange(
  value: unknown,
  minimum: number,
  maximum: number,
  fallback: number,
) {
  const normalized = Number(value);
  return Number.isInteger(normalized) &&
    normalized >= minimum &&
    normalized <= maximum
    ? normalized
    : fallback;
}

function optionalInteger(value: unknown, minimum: number, maximum: number) {
  const normalized = Number(value);
  return Number.isInteger(normalized) &&
    normalized >= minimum &&
    normalized <= maximum
    ? normalized
    : undefined;
}

function optionalPositiveNumber(value: unknown) {
  const normalized = Number(value);
  return Number.isFinite(normalized) && normalized > 0 ? normalized : undefined;
}

import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  effectiveMonthlyDueDate,
  evaluateNotificationReminders,
  isReminderDeliveryDue,
  type NotificationSnapshot,
} from "../src/lib/notification-reminders";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${String(expected)}, received ${String(actual)}`);
  }
}

const emptySnapshot: NotificationSnapshot = {
  notes: [],
  fixedExpenses: [],
  transactions: [],
  annualGoals: [],
  resolutions: [],
  sourceTimestamps: {},
};

assertEqual(
  effectiveMonthlyDueDate(2026, 2, 31),
  "2026-02-28",
  "due days clamp to the final day of short months",
);
assertEqual(
  effectiveMonthlyDueDate(2028, 2, 31),
  "2028-02-29",
  "due days preserve leap day",
);

const uncategorized = evaluateNotificationReminders({
  now: new Date("2026-07-21T15:00:00.000Z"),
  preferences: DEFAULT_NOTIFICATION_PREFERENCES,
  snapshot: {
    ...emptySnapshot,
    notes: [
      {
        id: "note-real",
        analysis: [
          { intent: "real", ignored: false, category: "sin categoria" },
        ],
        confirmedTransactionIds: [],
      },
      {
        id: "note-ignored",
        analysis: [{ intent: "real", ignored: true, category: "varios" }],
        confirmedTransactionIds: [],
      },
      {
        id: "note-intention",
        analysis: [
          { intent: "intencion", ignored: false, category: "sin categoria" },
        ],
        confirmedTransactionIds: [],
      },
      {
        id: "note-confirmed",
        analysis: [{ intent: "real", ignored: false, category: "varios" }],
        confirmedTransactionIds: ["transaction-1"],
      },
    ],
  },
});

assertEqual(
  uncategorized.filter((item) => item.type === "uncategorized_movement").length,
  1,
  "only unresolved real note items trigger the categorization reminder",
);
assertEqual(
  uncategorized.find((item) => item.type === "uncategorized_movement")?.href,
  "/#notas",
  "uncategorized reminders open Notes",
);

const upcomingExpense = evaluateNotificationReminders({
  now: new Date("2026-07-21T15:00:00.000Z"),
  preferences: DEFAULT_NOTIFICATION_PREFERENCES,
  snapshot: {
    ...emptySnapshot,
    fixedExpenses: [
      {
        id: "rent",
        name: "Alquiler",
        active: true,
        dueDay: 24,
        updatedAt: "2026-07-01T12:00:00.000Z",
      },
    ],
  },
});

assert(
  upcomingExpense.some((item) => item.key === "fixed-expense:rent:2026-07"),
  "a fixed expense becomes eligible three days before it is due",
);

const resolvedExpense = evaluateNotificationReminders({
  now: new Date("2026-07-26T15:00:00.000Z"),
  preferences: DEFAULT_NOTIFICATION_PREFERENCES,
  snapshot: {
    ...emptySnapshot,
    fixedExpenses: [
      {
        id: "rent",
        name: "Alquiler",
        active: true,
        dueDay: 24,
        updatedAt: "2026-07-01T12:00:00.000Z",
      },
    ],
    resolutions: [
      {
        reminderType: "fixed_expense_due",
        entityKey: "rent",
        periodKey: "2026-07",
        resolvedAt: "2026-07-24T15:30:00.000Z",
      },
    ],
  },
});

assert(
  !resolvedExpense.some((item) => item.type === "fixed_expense_due"),
  "a monthly expense resolution stops its reminders",
);

const monthlyActions = evaluateNotificationReminders({
  now: new Date("2026-07-15T15:00:00.000Z"),
  preferences: DEFAULT_NOTIFICATION_PREFERENCES,
  snapshot: {
    ...emptySnapshot,
    annualGoals: [
      {
        id: "goal-money",
        title: "Fondo de emergencia",
        status: "in_progress",
        progressTarget: 10_000,
        progressUnit: "USD",
        updatedAt: "2026-06-20T15:00:00.000Z",
      },
      {
        id: "goal-health",
        title: "Entrenar",
        status: "in_progress",
        progressTarget: 12,
        progressUnit: "sesiones",
        updatedAt: "2026-06-20T15:00:00.000Z",
      },
    ],
  },
});

assert(
  monthlyActions.some((item) => item.type === "investment_contribution"),
  "the monthly contribution stays pending after day 10",
);
assertEqual(
  monthlyActions.filter((item) => item.type === "savings_goal").length,
  1,
  "only monetary goals become monthly savings reminders",
);

const completedContribution = evaluateNotificationReminders({
  now: new Date("2026-07-15T15:00:00.000Z"),
  preferences: DEFAULT_NOTIFICATION_PREFERENCES,
  snapshot: {
    ...emptySnapshot,
    transactions: [
      {
        id: "investment-1",
        type: "inversion",
        date: "2026-07-12",
        confirmedAt: "2026-07-12T16:00:00.000Z",
      },
    ],
  },
});

assert(
  !completedContribution.some((item) => item.type === "investment_contribution"),
  "a confirmed investment in the current month resolves the contribution",
);

const staleAndQuarterly = evaluateNotificationReminders({
  now: new Date("2026-07-21T15:00:00.000Z"),
  preferences: DEFAULT_NOTIFICATION_PREFERENCES,
  snapshot: {
    ...emptySnapshot,
    sourceTimestamps: {
      dashboardSettingsUpdatedAt: "2026-06-21T14:59:59.000Z",
      targetPortfolioUpdatedAt: "2026-07-20T15:00:00.000Z",
    },
  },
});

assert(
  staleAndQuarterly.some(
    (item) => item.type === "stale_data" && item.entityKey === "dashboard_settings",
  ),
  "data becomes stale after 30 complete days",
);
assert(
  staleAndQuarterly.some(
    (item) => item.key === "portfolio-review:2026-Q3",
  ),
  "the current quarter stays pending until explicitly reviewed",
);

const reviewedSources = evaluateNotificationReminders({
  now: new Date("2026-07-21T15:00:00.000Z"),
  preferences: DEFAULT_NOTIFICATION_PREFERENCES,
  snapshot: {
    ...emptySnapshot,
    sourceTimestamps: {
      dashboardSettingsUpdatedAt: "2026-05-01T15:00:00.000Z",
    },
    resolutions: [
      {
        reminderType: "stale_data",
        entityKey: "dashboard_settings",
        periodKey: "2026-07-20",
        resolvedAt: "2026-07-20T15:00:00.000Z",
      },
      {
        reminderType: "portfolio_review",
        entityKey: "portfolio",
        periodKey: "2026-Q3",
        resolvedAt: "2026-07-02T15:00:00.000Z",
      },
    ],
  },
});

assert(
  !reviewedSources.some((item) => item.type === "stale_data"),
  "an explicit source review resets the stale-data clock",
);
assert(
  !reviewedSources.some((item) => item.type === "portfolio_review"),
  "an explicit quarterly review resolves that quarter",
);

assertEqual(
  isReminderDeliveryDue(
    "2026-07-19T15:00:01.000Z",
    new Date("2026-07-21T15:00:00.000Z"),
  ),
  false,
  "delivery waits for a complete 48-hour interval",
);
assertEqual(
  isReminderDeliveryDue(
    "2026-07-19T15:00:00.000Z",
    new Date("2026-07-21T15:00:00.000Z"),
  ),
  true,
  "delivery becomes due at exactly 48 hours",
);

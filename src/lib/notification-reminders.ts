export const NOTIFICATION_REMINDER_TYPES = [
  "uncategorized_movement",
  "fixed_expense_due",
  "investment_contribution",
  "savings_goal",
  "stale_data",
  "portfolio_review",
] as const;

export type NotificationReminderType =
  (typeof NOTIFICATION_REMINDER_TYPES)[number];

export type NotificationPreferences = {
  enabled: boolean;
  timezone: string;
  notificationHour: number;
  uncategorizedMovementsEnabled: boolean;
  fixedExpenseDueEnabled: boolean;
  investmentContributionEnabled: boolean;
  savingsGoalsEnabled: boolean;
  staleDataEnabled: boolean;
  portfolioReviewEnabled: boolean;
  contributionDay: number;
  savingsDay: number;
  staleAfterDays: number;
  portfolioFrequencyMonths: number;
};

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  enabled: false,
  timezone: "America/Montevideo",
  notificationHour: 12,
  uncategorizedMovementsEnabled: true,
  fixedExpenseDueEnabled: true,
  investmentContributionEnabled: true,
  savingsGoalsEnabled: true,
  staleDataEnabled: true,
  portfolioReviewEnabled: true,
  contributionDay: 10,
  savingsDay: 15,
  staleAfterDays: 30,
  portfolioFrequencyMonths: 3,
};

export type NotificationNoteAnalysisItem = {
  intent?: string;
  ignored?: boolean;
  category?: string;
};

export type NotificationNote = {
  id: string;
  analysis: NotificationNoteAnalysisItem[];
  confirmedTransactionIds: string[];
};

export type NotificationFixedExpense = {
  id: string;
  name: string;
  active: boolean;
  dueDay?: number;
  createdAt?: string;
  updatedAt?: string;
};

export type NotificationTransaction = {
  id: string;
  type: string;
  date?: string;
  confirmedAt?: string;
};

export type NotificationAnnualGoal = {
  id: string;
  title: string;
  status: string;
  progressTarget?: number;
  progressUnit?: string;
  updatedAt?: string;
};

export type NotificationResolution = {
  reminderType: NotificationReminderType;
  entityKey: string;
  periodKey: string;
  resolvedAt: string;
};

export type NotificationSourceTimestamps = {
  dashboardSettingsUpdatedAt?: string;
  targetPortfolioUpdatedAt?: string;
  botInvestmentUpdatedAt?: string;
};

export type NotificationSnapshot = {
  notes: NotificationNote[];
  fixedExpenses: NotificationFixedExpense[];
  transactions: NotificationTransaction[];
  annualGoals: NotificationAnnualGoal[];
  resolutions: NotificationResolution[];
  sourceTimestamps: NotificationSourceTimestamps;
};

export type NotificationReminder = {
  key: string;
  type: NotificationReminderType;
  title: string;
  detail: string;
  href: string;
  entityKey: string;
  periodKey: string;
  canResolveManually: boolean;
};

export type EvaluateNotificationRemindersInput = {
  now: Date;
  preferences: NotificationPreferences;
  snapshot: NotificationSnapshot;
};

const MONEY_UNITS = new Set(["USD", "UYU", "ARS", "EUR"]);
const UNCATEGORIZED_VALUES = new Set(["sin categoria", "varios"]);
const DAY_MS = 24 * 60 * 60 * 1000;

export function evaluateNotificationReminders({
  now,
  preferences,
  snapshot,
}: EvaluateNotificationRemindersInput): NotificationReminder[] {
  const dateKey = localDateKey(now, preferences.timezone);
  const { year, month, day } = dateKeyParts(dateKey);
  const monthKey = dateKey.slice(0, 7);
  const reminders: NotificationReminder[] = [];

  if (
    preferences.uncategorizedMovementsEnabled &&
    snapshot.notes.some(noteNeedsCategory)
  ) {
    reminders.push({
      key: "uncategorized-movements",
      type: "uncategorized_movement",
      title: "Movimientos sin categorizar",
      detail: "Revisa las notas reales que todavía no tienen una categoría clara.",
      href: "/#notas",
      entityKey: "pending-notes",
      periodKey: "open",
      canResolveManually: false,
    });
  }

  if (preferences.fixedExpenseDueEnabled) {
    for (const expense of snapshot.fixedExpenses) {
      const period = fixedExpenseReminderPeriod(expense, dateKey);

      if (
        !period ||
        hasExactResolution(
          snapshot.resolutions,
          "fixed_expense_due",
          expense.id,
          period,
        )
      ) {
        continue;
      }

      reminders.push({
        key: `fixed-expense:${expense.id}:${period}`,
        type: "fixed_expense_due",
        title: `Vencimiento: ${expense.name}`,
        detail: `Revisa el vencimiento del gasto fijo de ${period}.`,
        href: "/#configuracion",
        entityKey: expense.id,
        periodKey: period,
        canResolveManually: true,
      });
    }
  }

  if (
    preferences.investmentContributionEnabled &&
    day >= preferences.contributionDay &&
    !snapshot.transactions.some(
      (transaction) =>
        transaction.type === "inversion" &&
        transactionDateKey(transaction, preferences.timezone)?.startsWith(
          monthKey,
        ),
    )
  ) {
    reminders.push({
      key: `investment-contribution:${monthKey}`,
      type: "investment_contribution",
      title: "Aporte mensual pendiente",
      detail: "Confirma una inversión real de este mes cuando la hayas realizado.",
      href: "/#notas",
      entityKey: "monthly-contribution",
      periodKey: monthKey,
      canResolveManually: false,
    });
  }

  if (preferences.savingsGoalsEnabled && day >= preferences.savingsDay) {
    for (const goal of snapshot.annualGoals) {
      if (
        goal.status !== "in_progress" ||
        !positiveNumber(goal.progressTarget) ||
        !MONEY_UNITS.has((goal.progressUnit ?? "").trim().toUpperCase()) ||
        timestampIsInMonth(goal.updatedAt, monthKey, preferences.timezone)
      ) {
        continue;
      }

      reminders.push({
        key: `savings-goal:${goal.id}:${monthKey}`,
        type: "savings_goal",
        title: "Actualiza tu meta de ahorro",
        detail: goal.title,
        href: "/#vida",
        entityKey: goal.id,
        periodKey: monthKey,
        canResolveManually: false,
      });
    }
  }

  if (preferences.staleDataEnabled) {
    const sourceActivity = staleSourceActivity(snapshot);

    for (const source of sourceActivity) {
      const latestReview = latestResolutionTimestamp(
        snapshot.resolutions,
        "stale_data",
        source.entityKey,
      );
      const latestActivity = laterTimestamp(source.updatedAt, latestReview);

      if (
        !latestActivity ||
        daysBetweenDateKeys(
          localDateKey(new Date(latestActivity), preferences.timezone),
          dateKey,
        ) < preferences.staleAfterDays
      ) {
        continue;
      }

      reminders.push({
        key: `stale-data:${source.entityKey}`,
        type: "stale_data",
        title: "Datos para revisar",
        detail: source.detail,
        href:
          source.entityKey === "investments"
            ? "/#cartera"
            : "/#configuracion",
        entityKey: source.entityKey,
        periodKey: dateKey,
        canResolveManually: true,
      });
    }
  }

  if (preferences.portfolioReviewEnabled) {
    const quarter = Math.floor((month - 1) / preferences.portfolioFrequencyMonths) + 1;
    const periodKey = `${year}-Q${quarter}`;

    if (
      !hasExactResolution(
        snapshot.resolutions,
        "portfolio_review",
        "portfolio",
        periodKey,
      )
    ) {
      reminders.push({
        key: `portfolio-review:${periodKey}`,
        type: "portfolio_review",
        title: "Revisión trimestral de cartera",
        detail: "Revisa la asignación sin cambiar el plan por ruido de corto plazo.",
        href: "/#cartera",
        entityKey: "portfolio",
        periodKey,
        canResolveManually: true,
      });
    }
  }

  return reminders;
}

export function effectiveMonthlyDueDate(
  year: number,
  month: number,
  dueDay: number,
) {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const effectiveDay = Math.min(lastDay, Math.max(1, Math.trunc(dueDay)));

  return dateKeyFromParts(year, month, effectiveDay);
}

export function notificationPeriodKey(
  type: NotificationReminderType,
  dateKey: string,
) {
  if (type === "portfolio_review") {
    const { year, month } = dateKeyParts(dateKey);
    return `${year}-Q${Math.floor((month - 1) / 3) + 1}`;
  }

  if (
    type === "fixed_expense_due" ||
    type === "investment_contribution" ||
    type === "savings_goal"
  ) {
    return dateKey.slice(0, 7);
  }

  return dateKey;
}

export function isReminderDeliveryDue(
  lastSuccessfulAt: string | undefined,
  now: Date,
  repeatDays = 2,
) {
  if (!lastSuccessfulAt) return true;

  const parsed = new Date(lastSuccessfulAt);
  if (Number.isNaN(parsed.getTime())) return true;

  return now.getTime() - parsed.getTime() >= repeatDays * DAY_MS;
}

export function localDateKey(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return `${values.year}-${values.month}-${values.day}`;
}

export function localHour(date: Date, timeZone: string) {
  const hour = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  })
    .formatToParts(date)
    .find((part) => part.type === "hour")?.value;

  return Number(hour ?? -1);
}

function noteNeedsCategory(note: NotificationNote) {
  if (note.confirmedTransactionIds.length > 0) return false;

  return note.analysis.some(
    (item) =>
      item.intent === "real" &&
      !item.ignored &&
      UNCATEGORIZED_VALUES.has((item.category ?? "").trim().toLowerCase()),
  );
}

function fixedExpenseReminderPeriod(
  expense: NotificationFixedExpense,
  currentDateKey: string,
) {
  if (!expense.active || !validDueDay(expense.dueDay)) return undefined;

  const { year, month } = dateKeyParts(currentDateKey);
  const currentDueDate = effectiveMonthlyDueDate(year, month, expense.dueDay);
  const daysUntilCurrentDue = daysBetweenDateKeys(currentDateKey, currentDueDate);

  if (daysUntilCurrentDue <= 3) return currentDueDate.slice(0, 7);

  const previous = previousMonth(year, month);
  const previousDueDate = effectiveMonthlyDueDate(
    previous.year,
    previous.month,
    expense.dueDay,
  );
  const createdDate = timestampDateKey(expense.createdAt);

  if (createdDate && createdDate > previousDueDate) return undefined;
  return previousDueDate.slice(0, 7);
}

function transactionDateKey(
  transaction: NotificationTransaction,
  timeZone: string,
) {
  if (transaction.date && /^\d{4}-\d{2}-\d{2}$/.test(transaction.date)) {
    return transaction.date;
  }

  if (!transaction.confirmedAt) return undefined;
  const parsed = new Date(transaction.confirmedAt);
  return Number.isNaN(parsed.getTime()) ? undefined : localDateKey(parsed, timeZone);
}

function timestampIsInMonth(
  timestamp: string | undefined,
  monthKey: string,
  timeZone: string,
) {
  if (!timestamp) return false;
  const parsed = new Date(timestamp);

  return (
    !Number.isNaN(parsed.getTime()) &&
    localDateKey(parsed, timeZone).startsWith(monthKey)
  );
}

function staleSourceActivity(snapshot: NotificationSnapshot) {
  const activeExpenseUpdates = snapshot.fixedExpenses
    .filter((expense) => expense.active)
    .map((expense) => expense.updatedAt)
    .filter((value): value is string => Boolean(value));
  const investmentUpdates = [
    snapshot.sourceTimestamps.targetPortfolioUpdatedAt,
    snapshot.sourceTimestamps.botInvestmentUpdatedAt,
    ...snapshot.transactions
      .filter((transaction) => transaction.type === "inversion")
      .map((transaction) => transaction.confirmedAt),
  ].filter((value): value is string => Boolean(value));

  return [
    {
      entityKey: "dashboard_settings",
      detail: "Los datos base llevan 30 días sin revisión.",
      updatedAt: snapshot.sourceTimestamps.dashboardSettingsUpdatedAt,
    },
    {
      entityKey: "fixed_expenses",
      detail: "Los gastos fijos llevan 30 días sin revisión.",
      updatedAt: latestTimestamp(activeExpenseUpdates),
    },
    {
      entityKey: "investments",
      detail: "Las inversiones llevan 30 días sin revisión.",
      updatedAt: latestTimestamp(investmentUpdates),
    },
  ];
}

function hasExactResolution(
  resolutions: NotificationResolution[],
  reminderType: NotificationReminderType,
  entityKey: string,
  periodKey: string,
) {
  return resolutions.some(
    (resolution) =>
      resolution.reminderType === reminderType &&
      resolution.entityKey === entityKey &&
      resolution.periodKey === periodKey,
  );
}

function latestResolutionTimestamp(
  resolutions: NotificationResolution[],
  reminderType: NotificationReminderType,
  entityKey: string,
) {
  return latestTimestamp(
    resolutions
      .filter(
        (resolution) =>
          resolution.reminderType === reminderType &&
          resolution.entityKey === entityKey,
      )
      .map((resolution) => resolution.resolvedAt),
  );
}

function latestTimestamp(values: string[]) {
  return values.reduce<string | undefined>(
    (latest, value) => laterTimestamp(latest, value),
    undefined,
  );
}

function laterTimestamp(left?: string, right?: string) {
  if (!left) return right;
  if (!right) return left;

  const leftTime = new Date(left).getTime();
  const rightTime = new Date(right).getTime();

  if (Number.isNaN(leftTime)) return Number.isNaN(rightTime) ? undefined : right;
  if (Number.isNaN(rightTime)) return left;
  return rightTime > leftTime ? right : left;
}

function validDueDay(value: number | undefined): value is number {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 31;
}

function positiveNumber(value: number | undefined) {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function previousMonth(year: number, month: number) {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

function timestampDateKey(value: string | undefined) {
  if (!value) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) return undefined;
  return dateKeyFromParts(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth() + 1,
    parsed.getUTCDate(),
  );
}

function daysBetweenDateKeys(from: string, to: string) {
  return Math.floor((dateKeyOrdinal(to) - dateKeyOrdinal(from)) / DAY_MS);
}

function dateKeyOrdinal(value: string) {
  const { year, month, day } = dateKeyParts(value);
  return Date.UTC(year, month - 1, day);
}

function dateKeyParts(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return { year, month, day };
}

function dateKeyFromParts(year: number, month: number, day: number) {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

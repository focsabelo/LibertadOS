export type PendingPurchaseStatus = "pending" | "resolved";

export type PendingPurchase = {
  id: string;
  userId: string;
  source: "apple_pay";
  externalEventId: string;
  occurredAt: string;
  amount?: number;
  currency?: string;
  merchant?: string;
  status: PendingPurchaseStatus;
  nextReminderAt: string;
  lastNotifiedAt?: string;
  notificationSequence: number;
  reminderClaimedAt?: string;
  linkedNoteId?: string;
  resolvedAt?: string;
};

export type PendingPurchaseRow = {
  id: string;
  user_id: string;
  source: "apple_pay";
  external_event_id: string;
  occurred_at: string;
  amount: number | null;
  currency: string | null;
  merchant: string | null;
  status: PendingPurchaseStatus;
  next_reminder_at: string;
  last_notified_at?: string | null;
  notification_sequence: number;
  reminder_claimed_at?: string | null;
  linked_note_id?: string | null;
  resolved_at?: string | null;
};

export type PendingPurchaseNoteDraft = {
  id: string;
  folder: "Gastos";
  currency: string;
  movementDate: string;
  title: "Compra con Apple Pay";
  body: string;
  createdAt: string;
  updatedAt: string;
  analysis: [];
  confirmedTransactionIds: string[];
};

export type PendingPurchaseNoteInput = {
  id: string;
  folder: string;
  currency: string;
  movementDate?: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  analysis: unknown[];
};

type ZonedDateTimeParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

export function pendingPurchaseFromRow(row: PendingPurchaseRow): PendingPurchase {
  return {
    id: row.id,
    userId: row.user_id,
    source: row.source,
    externalEventId: row.external_event_id,
    occurredAt: row.occurred_at,
    amount: optionalNumber(row.amount),
    currency: optionalString(row.currency),
    merchant: optionalString(row.merchant),
    status: row.status,
    nextReminderAt: row.next_reminder_at,
    lastNotifiedAt: optionalString(row.last_notified_at),
    notificationSequence: row.notification_sequence,
    reminderClaimedAt: optionalString(row.reminder_claimed_at),
    linkedNoteId: optionalString(row.linked_note_id),
    resolvedAt: optionalString(row.resolved_at),
  };
}

export function nextPendingPurchaseReminderAt(
  reference: Date,
  timeZone = "America/Montevideo",
) {
  const candidate = new Date(reference.getTime() + 2 * 60 * 60 * 1000);
  const parts = zonedDateTimeParts(candidate, timeZone);

  if (parts.hour >= 8) {
    return candidate;
  }

  return zonedDateTimeToUtc(
    { ...parts, hour: 8, minute: 0, second: 0 },
    timeZone,
  );
}

export function pendingPurchaseReminderKey(purchase: PendingPurchase) {
  return `pending-purchase:${purchase.id}:${purchase.notificationSequence}`;
}

export async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );

  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function pendingPurchaseNoteDraft(
  purchase: PendingPurchase,
  noteId: string,
  now = new Date(),
): PendingPurchaseNoteDraft {
  const currency = purchase.currency || "UYU";
  const amount = purchase.amount;
  const merchant = purchase.merchant || "[completar]";
  const body = amount === undefined
    ? "Compra con Apple Pay.\nMonto: [completar]\nComercio: [completar]"
    : `Gaste ${amount} ${currency} en ${merchant} con Apple Pay.`;
  const timestamp = now.toISOString();
  const movementDate = zonedDateTimeParts(
    new Date(purchase.occurredAt),
    "America/Montevideo",
  );

  return {
    id: noteId,
    folder: "Gastos",
    currency,
    movementDate: dateKeyFromParts(movementDate),
    title: "Compra con Apple Pay",
    body,
    createdAt: timestamp,
    updatedAt: timestamp,
    analysis: [],
    confirmedTransactionIds: [],
  };
}

function dateKeyFromParts({ year, month, day }: ZonedDateTimeParts) {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function zonedDateTimeParts(date: Date, timeZone: string): ZonedDateTimeParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)]),
  );

  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
  };
}

function zonedDateTimeToUtc(
  dateTime: ZonedDateTimeParts,
  timeZone: string,
) {
  const target = Date.UTC(
    dateTime.year,
    dateTime.month - 1,
    dateTime.day,
    dateTime.hour,
    dateTime.minute,
    dateTime.second,
  );
  let timestamp = target;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const current = zonedDateTimeParts(new Date(timestamp), timeZone);
    const currentAsUtc = Date.UTC(
      current.year,
      current.month - 1,
      current.day,
      current.hour,
      current.minute,
      current.second,
    );
    const correction = target - currentAsUtc;

    if (correction === 0) break;
    timestamp += correction;
  }

  return new Date(timestamp);
}

function optionalString(value: string | null | undefined) {
  return value?.trim() || undefined;
}

function optionalNumber(value: number | null) {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

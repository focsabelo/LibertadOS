import {
  nextPendingPurchaseReminderAt,
  pendingPurchaseFromRow,
  pendingPurchaseNoteDraft,
  pendingPurchaseReminderKey,
} from "../src/lib/pending-purchases";
import { listenForPendingPurchaseRefresh } from "../src/lib/pending-purchase-refresh";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function equal(actual: unknown, expected: unknown, message: string) {
  if (actual !== expected) throw new Error(`${message}: ${actual} !== ${expected}`);
}

equal(
  nextPendingPurchaseReminderAt(new Date("2026-07-21T13:15:00Z")).toISOString(),
  "2026-07-21T15:15:00.000Z",
  "10:15 Montevideo advances to 12:15",
);
equal(
  nextPendingPurchaseReminderAt(new Date("2026-07-22T01:30:00Z")).toISOString(),
  "2026-07-22T11:00:00.000Z",
  "22:30 Montevideo resumes at 08:00 next day",
);
equal(
  nextPendingPurchaseReminderAt(new Date("2026-07-22T02:45:00Z")).toISOString(),
  "2026-07-22T11:00:00.000Z",
  "23:45 Montevideo resumes at 08:00 next day",
);

const purchase = pendingPurchaseFromRow({
  id: "00000000-0000-4000-8000-000000000010",
  user_id: "00000000-0000-4000-8000-000000000001",
  source: "apple_pay",
  external_event_id: "00000000-0000-4000-8000-000000000020",
  occurred_at: "2026-07-21T18:30:00Z",
  amount: null,
  currency: null,
  merchant: "",
  status: "pending",
  next_reminder_at: "2026-07-21T20:30:00Z",
  notification_sequence: 0,
});
equal(purchase.amount, undefined, "null amount stays unknown");
equal(purchase.merchant, undefined, "blank merchant stays unknown");
equal(
  pendingPurchaseReminderKey(purchase),
  `pending-purchase:${purchase.id}:0`,
  "each occurrence has a stable key",
);

const note = pendingPurchaseNoteDraft(
  { ...purchase, amount: 1250.5, currency: "UYU", merchant: "Almacen" },
  "00000000-0000-4000-8000-000000000030",
  new Date("2026-07-21T19:00:00Z"),
);
equal(note.folder, "Gastos", "pending purchases create expense notes");
assert(note.body.includes("1250.5 UYU") && note.body.includes("Almacen"), "known fields prefill the note");
assert(note.confirmedTransactionIds.length === 0, "templates never self-confirm");

const nearMidnightNote = pendingPurchaseNoteDraft(
  { ...purchase, occurredAt: "2026-07-22T01:30:00.000Z" },
  "00000000-0000-4000-8000-000000000031",
  new Date("2026-07-22T02:00:00Z"),
);
equal(
  nearMidnightNote.movementDate,
  "2026-07-21",
  "note movement date follows Montevideo rather than UTC",
);

const refreshWindow = new EventTarget();
const refreshDocument = Object.assign(new EventTarget(), {
  visibilityState: "hidden" as DocumentVisibilityState,
});
let refreshCount = 0;
const stopListeningForRefresh = listenForPendingPurchaseRefresh({
  windowTarget: refreshWindow,
  documentTarget: refreshDocument,
  onRefresh: () => {
    refreshCount += 1;
  },
});

refreshWindow.dispatchEvent(new Event("focus"));
equal(refreshCount, 1, "returning to the app refreshes pending purchases");

refreshDocument.dispatchEvent(new Event("visibilitychange"));
equal(refreshCount, 1, "a hidden app does not refresh pending purchases");

refreshDocument.visibilityState = "visible";
refreshDocument.dispatchEvent(new Event("visibilitychange"));
equal(refreshCount, 2, "a visible app refreshes pending purchases");

stopListeningForRefresh();
refreshWindow.dispatchEvent(new Event("focus"));
equal(refreshCount, 2, "unmounted Notes stops refreshing pending purchases");

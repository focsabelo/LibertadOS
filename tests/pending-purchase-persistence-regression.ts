import { existsSync, readFileSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createPendingPurchaseNote,
  loadPendingPurchases,
} from "../src/lib/pending-purchase-persistence";
import { pendingPurchaseNoteDraft } from "../src/lib/pending-purchases";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function equal(actual: unknown, expected: unknown, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${String(expected)}, received ${String(actual)}`);
  }
}

const migrationPath =
  "supabase/migrations/20260721150000_create_pending_apple_pay_purchases.sql";
assert(existsSync(migrationPath), "the pending-purchase migration exists");
const migration = readFileSync(migrationPath, "utf8");

for (const table of ["pending_purchases", "apple_pay_webhook_credentials"]) {
  assert(
    migration.includes(`create table public.${table}`),
    `migration creates ${table}`,
  );
  assert(
    migration.includes(`alter table public.${table} enable row level security`),
    `${table} enables RLS`,
  );
}

assert(
  migration.includes("unique (user_id, source, external_event_id)"),
  "webhook events are idempotent",
);
assert(
  migration.includes("unique (linked_note_id)"),
  "one note cannot link two purchases",
);
assert(
  migration.includes("grant select on public.pending_purchases to authenticated"),
  "authenticated clients only receive pending-purchase reads",
);
assert(
  !migration.includes("grant update on public.pending_purchases to authenticated"),
  "authenticated clients cannot resolve purchases directly",
);
assert(
  !migration.includes("grant select on public.apple_pay_webhook_credentials"),
  "credential hashes are never granted to browser clients",
);

for (const rpc of [
  "create_pending_purchase_note",
  "confirm_financial_note_and_resolve_purchase",
  "claim_due_pending_purchases",
  "complete_pending_purchase_reminder",
  "release_pending_purchase_reminder",
]) {
  assert(
    migration.includes(`function public.${rpc}`),
    `migration creates ${rpc}`,
  );
}

assert(
  /create or replace function public\.create_pending_purchase_note[\s\S]*?security definer[\s\S]*?auth\.uid\(\)/.test(
    migration,
  ),
  "note linking uses a hardened authenticated definer",
);
assert(
  /create or replace function public\.confirm_financial_note_and_resolve_purchase[\s\S]*?security definer[\s\S]*?type'\s*=\s*'gasto'[\s\S]*?intent'\s*=\s*'real'/.test(
    migration,
  ),
  "atomic resolution requires a real expense",
);
assert(
  migration.includes("for update skip locked") &&
    migration.includes("interval '10 minutes'"),
  "scheduled claims are concurrent and recover stale work",
);
assert(
  migration.includes("*/5 * * * *"),
  "the existing reminder job is rescheduled every five minutes",
);

const userId = "00000000-0000-4000-8000-000000000001";
const purchaseId = "00000000-0000-4000-8000-000000000010";
const row = {
  id: purchaseId,
  user_id: userId,
  source: "apple_pay" as const,
  external_event_id: "00000000-0000-4000-8000-000000000020",
  occurred_at: "2026-07-21T18:30:00.000Z",
  amount: null,
  currency: null,
  merchant: null,
  status: "pending" as const,
  next_reminder_at: "2026-07-21T20:30:00.000Z",
  last_notified_at: null,
  notification_sequence: 0,
  reminder_claimed_at: null,
  linked_note_id: null,
  resolved_at: null,
};

async function runPersistenceChecks() {
  const calls: Array<[string, unknown]> = [];
  const query = {
    select(columns: string) {
      calls.push(["select", columns]);
      return this;
    },
    eq(column: string, value: unknown) {
      calls.push([`eq:${column}`, value]);
      return this;
    },
    order(column: string, options: unknown) {
      calls.push([`order:${column}`, options]);
      return Promise.resolve({ data: [row], error: null });
    },
  };
  const client = {
    from(table: string) {
      calls.push(["from", table]);
      return query;
    },
    rpc(name: string, payload: Record<string, unknown>) {
      calls.push([`rpc:${name}`, payload]);
      return Promise.resolve({ data: payload.p_note_id ?? purchaseId, error: null });
    },
  } as unknown as SupabaseClient;

  const purchases = await loadPendingPurchases(client, userId);
  equal(purchases.length, 1, "one pending row maps to one purchase");
  equal(purchases[0].id, purchaseId, "mapped purchase keeps its id");
  assert(
    calls.some(([name, value]) => name === "eq:user_id" && value === userId),
    "pending reads scope to the authenticated user",
  );
  assert(
    calls.some(([name, value]) => name === "eq:status" && value === "pending"),
    "pending reads exclude resolved rows",
  );
  assert(
    calls.some(([name]) => name === "order:occurred_at"),
    "pending reads order by occurrence time",
  );

  const purchase = purchases[0];
  const note = pendingPurchaseNoteDraft(
    purchase,
    "00000000-0000-4000-8000-000000000030",
    new Date("2026-07-21T19:00:00.000Z"),
  );
  const linkedNoteId = await createPendingPurchaseNote(
    client,
    userId,
    purchase.id,
    note,
  );
  equal(linkedNoteId, note.id, "link RPC returns the linked note id");
  const rpcCall = calls.find(([name]) => name === "rpc:create_pending_purchase_note");
  assert(rpcCall, "note creation uses its validated RPC");
  const payload = rpcCall[1] as Record<string, unknown>;
  equal(payload.p_purchase_id, purchase.id, "RPC receives the selected purchase");
  equal(payload.p_note_id, note.id, "RPC receives the generated note id");
  equal(payload.p_user_id, userId, "RPC receives the authenticated owner");
}

void runPersistenceChecks().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

const persistenceSource = readFileSync("src/lib/supabase-persistence.ts", "utf8");
assert(
  persistenceSource.includes("pendingPurchaseId") &&
    persistenceSource.includes("confirm_financial_note_and_resolve_purchase"),
  "financial-note confirmation selects the atomic purchase RPC when linked",
);

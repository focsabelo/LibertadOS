import type { SupabaseClient } from "@supabase/supabase-js";
import type { FinancialNote } from "./financial-notes";
import {
  pendingPurchaseFromRow,
  type PendingPurchase,
  type PendingPurchaseRow,
} from "./pending-purchases";

const PENDING_PURCHASE_COLUMNS = [
  "id",
  "user_id",
  "source",
  "external_event_id",
  "occurred_at",
  "amount",
  "currency",
  "merchant",
  "status",
  "next_reminder_at",
  "last_notified_at",
  "notification_sequence",
  "reminder_claimed_at",
  "linked_note_id",
  "resolved_at",
].join(", ");

export async function loadPendingPurchases(
  supabase: SupabaseClient,
  userId: string,
): Promise<PendingPurchase[]> {
  const { data, error } = await supabase
    .from("pending_purchases")
    .select(PENDING_PURCHASE_COLUMNS)
    .eq("user_id", userId)
    .eq("status", "pending")
    .order("occurred_at", { ascending: false });

  if (error) throw normalizePendingPurchaseError(error);
  return (data ?? []).map((row: unknown) =>
    pendingPurchaseFromRow(row as PendingPurchaseRow),
  );
}

export async function createPendingPurchaseNote(
  supabase: SupabaseClient,
  userId: string,
  purchaseId: string,
  note: FinancialNote,
) {
  const { data, error } = await supabase.rpc("create_pending_purchase_note", {
    p_user_id: userId,
    p_purchase_id: purchaseId,
    p_note_id: note.id,
    p_folder: note.folder,
    p_currency: note.currency,
    p_movement_date: note.movementDate ?? note.updatedAt.slice(0, 10),
    p_title: note.title,
    p_body: note.body,
    p_created_at: note.createdAt,
    p_updated_at: note.updatedAt,
    p_analysis: note.analysis,
  });

  if (error) throw normalizePendingPurchaseError(error);
  return String(data ?? note.id);
}

export async function loadDuePendingPurchases(
  supabase: SupabaseClient,
  now: string,
  limit = 100,
) {
  const { data, error } = await supabase.rpc("claim_due_pending_purchases", {
    p_now: now,
    p_limit: limit,
  });

  if (error) throw normalizePendingPurchaseError(error);
  return (data ?? []).map((row: unknown) =>
    pendingPurchaseFromRow(row as PendingPurchaseRow),
  );
}

export async function completePendingPurchaseReminder(
  supabase: SupabaseClient,
  input: {
    purchaseId: string;
    claimedAt: string;
    sentAt: string;
    nextReminderAt: string;
  },
) {
  const { data, error } = await supabase.rpc(
    "complete_pending_purchase_reminder",
    {
      p_purchase_id: input.purchaseId,
      p_claimed_at: input.claimedAt,
      p_sent_at: input.sentAt,
      p_next_reminder_at: input.nextReminderAt,
    },
  );

  if (error) throw normalizePendingPurchaseError(error);
  return Boolean(data);
}

export async function releasePendingPurchaseReminder(
  supabase: SupabaseClient,
  purchaseId: string,
  claimedAt: string,
) {
  const { data, error } = await supabase.rpc(
    "release_pending_purchase_reminder",
    {
      p_purchase_id: purchaseId,
      p_claimed_at: claimedAt,
    },
  );

  if (error) throw normalizePendingPurchaseError(error);
  return Boolean(data);
}

function normalizePendingPurchaseError(error: unknown) {
  if (error instanceof Error) return error;

  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    const detail = [record.message, record.details, record.hint]
      .filter((value): value is string => typeof value === "string")
      .join(" ");
    if (detail) return new Error(detail);
  }

  return new Error("No se pudieron sincronizar las compras pendientes.");
}

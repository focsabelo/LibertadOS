import type { SupabaseClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import {
  closeMonthlyFinancialClosure,
  loadMonthlyFinancialClosures,
  monthlyFinancialClosureFromRow,
  monthlyFinancialClosureToPayload,
  reopenMonthlyFinancialClosure,
  saveMonthlyFinancialClosureDraft,
} from "../src/lib/monthly-financial-closure-persistence";
import type { MonthlyFinancialClosure } from "../src/lib/monthly-financial-closures";

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
}

const userId = "00000000-0000-4000-8000-000000000001";
const migrationSource = readFileSync(
  "supabase/migrations/20260705120000_create_monthly_financial_closures.sql",
  "utf8",
);

assertEqual(
  migrationSource.includes(
    'create policy "Users can insert own monthly financial closures"',
  ),
  false,
  "direct table inserts stay unavailable outside the confirmed RPC flow",
);
assertEqual(
  (migrationSource.match(/security definer/g) ?? []).length >= 4,
  true,
  "closure mutations and archival use guarded definer functions",
);
assertEqual(
  migrationSource.includes(
    "revoke insert, update, delete on public.monthly_financial_closures from authenticated, anon",
  ),
  true,
  "authenticated clients cannot bypass closure lifecycle RPCs",
);
const closure: MonthlyFinancialClosure = {
  monthKey: "2026-06",
  status: "draft",
  version: 1,
  sourceTransactionCutoff: "2026-07-02T12:00:00.000Z",
  summary: {
    baseMonthlyIncome: 2_000,
    extraIncome: 300,
    monthlyIncome: 2_300,
    monthlyExpenses: 800,
    fixedExpensesOutsideNotes: 92,
    monthlyResult: 1_400,
    savingRate: 60.87,
    investmentAmount: 400,
    debtAdded: 100,
    debtBalance: 23_000,
    netWorth: 50_000,
    investedCapital: 20_000,
    freedomNumber: 300_000,
    freedomProgressPercent: 6.67,
  },
  wealthSnapshot: [],
  portfolioSnapshot: [],
  businessesSnapshot: [],
  note: "Sostener el aporte",
};

const payload = monthlyFinancialClosureToPayload(userId, closure);

assertEqual(payload.user_id, userId, "payload carries the authenticated user");
assertEqual(payload.month_key, "2026-06", "payload carries the selected month");
assertEqual(payload.source_transaction_cutoff, closure.sourceTransactionCutoff, "payload carries the cutoff");
assertEqual(payload.summary.monthlyResult, 1_400, "payload preserves the summary");
assertEqual(payload.summary.fixedExpensesOutsideNotes, 92, "persist the fixed commitments separately");
assertEqual(payload.summary.freedomProgressPercent, 6.67, "save invested progress");
assertEqual(payload.summary.netWorth, 50_000, "save historical net worth as an amount");
assertEqual("netWorthProgressPercent" in payload.summary, false, "omit the retired ratio from new summaries");

const mapped = monthlyFinancialClosureFromRow({
  id: "00000000-0000-4000-8000-000000000010",
  month_key: "2026-06",
  status: "closed",
  version: 2,
  source_transaction_cutoff: "2026-07-02T12:00:00.000Z",
  summary: {
    netWorth: 1_000_000,
    investedCapital: 180_000,
    freedomNumber: 900_000,
    freedomProgressPercent: 100,
    netWorthProgressPercent: 100,
  },
  wealth_snapshot: [],
  portfolio_snapshot: [],
  businesses_snapshot: [],
  note: "Sostener el aporte",
  closed_at: "2026-07-03T12:00:00.000Z",
  created_at: "2026-07-02T12:00:00.000Z",
  updated_at: "2026-07-03T12:00:00.000Z",
});

assertEqual(mapped.status, "closed", "row mapping restores status");
assertEqual(mapped.version, 2, "row mapping restores version");
assertEqual(mapped.summary.netWorth, 1_000_000, "row mapping keeps historical net worth");
assertEqual(mapped.summary.fixedExpensesOutsideNotes, 0, "older closures have no added fixed commitments");
assertEqual(mapped.summary.freedomProgressPercent, 20, "legacy progress uses the recorded capital and target");
assertEqual("netWorthProgressPercent" in mapped.summary, false, "omit the retired ratio when loading legacy rows");
assertEqual(mapped.closedAt, "2026-07-03T12:00:00.000Z", "row mapping restores timestamps");

type RpcCall = { name: string; args: Record<string, unknown> };

function createRpcSupabase() {
  const calls: RpcCall[] = [];
  const row = {
    id: "00000000-0000-4000-8000-000000000010",
    ...payload,
    status: "closed",
    closed_at: "2026-07-03T12:00:00.000Z",
    created_at: "2026-07-02T12:00:00.000Z",
    updated_at: "2026-07-03T12:00:00.000Z",
  };

  return {
    calls,
    client: {
      rpc(name: string, args: Record<string, unknown>) {
        calls.push({ name, args });
        return Promise.resolve({ data: row, error: null });
      },
    } as unknown as SupabaseClient,
  };
}

function createLoadSupabase() {
  const rows = [
    {
      id: "00000000-0000-4000-8000-000000000009",
      ...payload,
      month_key: "2026-05",
    },
    {
      id: "00000000-0000-4000-8000-000000000010",
      ...payload,
      month_key: "2026-06",
    },
  ];

  return {
    from() {
      return {
        select() {
          return {
            eq() {
              return {
                order() {
                  return Promise.resolve({ data: rows, error: null });
                },
              };
            },
          };
        },
      };
    },
  } as unknown as SupabaseClient;
}

async function runAsyncCases() {
  const supabase = createRpcSupabase();
  const loaded = await loadMonthlyFinancialClosures(
    createLoadSupabase(),
    userId,
  );

  assertEqual(
    loaded.map((item) => item.monthKey).join(","),
    "2026-06,2026-05",
    "loaded closures stay ordered from newest to oldest",
  );

  await saveMonthlyFinancialClosureDraft(supabase.client, userId, closure);
  await closeMonthlyFinancialClosure(supabase.client, userId, closure);
  await reopenMonthlyFinancialClosure(supabase.client, userId, "2026-06");

  assertEqual(supabase.calls.length, 3, "each mutation uses one atomic RPC");
  assertEqual(
    supabase.calls[0]?.name,
    "save_monthly_financial_closure_draft",
    "draft save uses the draft RPC",
  );
  assertEqual(
    supabase.calls[1]?.name,
    "close_monthly_financial_closure",
    "close uses the close RPC",
  );
  assertEqual(
    supabase.calls[2]?.name,
    "reopen_monthly_financial_closure",
    "reopen uses the reopen RPC",
  );
  assertEqual(
    supabase.calls[1]?.args.p_user_id,
    userId,
    "close RPC is scoped to the authenticated user",
  );
  assertEqual(
    supabase.calls[2]?.args.p_month_key,
    "2026-06",
    "reopen RPC targets one month",
  );
}

runAsyncCases().catch((error) => {
  throw error;
});

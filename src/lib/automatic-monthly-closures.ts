import type { SupabaseClient } from "@supabase/supabase-js";
import {
  analyzeTargetPortfolio,
  calculateEffectiveInputs,
  confirmedTransactionsSummary,
  selectUsdDashboardData,
  type MonthlyReviewTransaction,
} from "./finance";
import type { ConfirmedFinancialTransaction } from "./financial-notes";
import { fixedMonthlyExpenseFromRow } from "./fixed-monthly-expenses";
import {
  buildMonthlyFinancialClosureDraft,
  type MonthlyFinancialClosure,
} from "./monthly-financial-closures";
import {
  loadMonthlyFinancialClosures,
  monthlyFinancialClosureToPayload,
  mutateMonthlyFinancialClosure,
} from "./monthly-financial-closure-persistence";
import {
  loadConfirmedTransactions,
  normalizeDashboardData,
  normalizeSupabasePersistenceError,
  transactionFromRow,
} from "./supabase-persistence";

type AutomaticClosureMetadata = {
  month_key: string;
  pending_count: number;
  estimated_fixed_conversion: boolean;
};

export type AutomaticClosureSource = {
  month_key: string;
  captured_at: string;
  dashboard: Parameters<typeof normalizeDashboardData>[0];
  transactions: Record<string, unknown>[];
  fixed_expenses: Record<string, unknown>[];
  uyu_per_usd: number | null;
};

export function buildAutomaticClosure(
  source: AutomaticClosureSource,
  latest?: { closure: MonthlyFinancialClosure; transactions: ConfirmedFinancialTransaction[] },
) {
  const { inputs, wealthAssets, portfolioSettings, botOperaInvestment, ownedBusinesses } =
    normalizeDashboardData(source.dashboard);
  const monthKey = source.month_key;
  const frozenTransactions = source.transactions.map(transactionFromRow);
  const transactions = latest
    ? [
        ...frozenTransactions.filter((item) => !item.date.startsWith(monthKey)),
        ...latest.transactions.filter((item) => item.date.startsWith(monthKey)),
      ]
    : frozenTransactions;
  const { confirmedTransactions, fixedMonthlyExpenses } = selectUsdDashboardData(
    transactions,
    source.fixed_expenses.map(fixedMonthlyExpenseFromRow),
  );
  const frozenConfirmedTransactions = latest
    ? selectUsdDashboardData(frozenTransactions, []).confirmedTransactions
    : confirmedTransactions;
  const uyuPerUsdRate = Number(source.uyu_per_usd) || undefined;
  const portfolio = analyzeTargetPortfolio(portfolioSettings, frozenConfirmedTransactions, botOperaInvestment);
  const financialInputs = calculateEffectiveInputs(
    inputs,
    confirmedTransactionsSummary(confirmedTransactions, {
      fixedMonthlyExpenses,
      uyuPerUsdRate,
      today: new Date(`${monthKey}-15T12:00:00`),
    }),
    { wealthAssets, investmentCapitalAmount: portfolio.totalCurrentAmount },
  );
  const draft = buildMonthlyFinancialClosureDraft({
    monthKey,
    generatedAt: source.captured_at,
    transactions: confirmedTransactions,
    fixedExpenses: fixedMonthlyExpenses,
    uyuPerUsdRate,
    financialInputs,
    wealthAssets,
    portfolioAssets: portfolio.assets,
    ownedBusinesses,
  });

  if (!latest) return draft;

  const { closure } = latest;
  return {
    ...closure,
    sourceTransactionCutoff: confirmedTransactions.reduce(
      (cutoff, item) => item.date.startsWith(monthKey) &&
        Date.parse(item.confirmedAt) > Date.parse(cutoff) ? item.confirmedAt : cutoff,
      closure.sourceTransactionCutoff,
    ),
    summary: {
      ...draft.summary,
      netWorth: closure.summary.netWorth,
      investedCapital: closure.summary.investedCapital,
      freedomNumber: closure.summary.freedomNumber,
      freedomProgressPercent: closure.summary.freedomProgressPercent,
    },
  };
}

export function countLateClosureMovements(
  closure: MonthlyFinancialClosure | undefined,
  transactions: readonly (MonthlyReviewTransaction & { confirmedAt: string })[],
) {
  if (!closure?.automaticCapturedAt || closure.status !== "closed") return 0;
  const cutoff = Date.parse(closure.sourceTransactionCutoff);
  return transactions.filter((item) => item.date.startsWith(closure.monthKey) &&
    Date.parse(item.confirmedAt) > cutoff).length;
}

export async function syncAutomaticMonthlyClosures(
  supabase: SupabaseClient,
  userId: string,
) {
  const [closures, { data, error }] = await Promise.all([
    loadMonthlyFinancialClosures(supabase, userId),
    supabase.from("monthly_financial_closure_sources")
      .select("month_key, pending_count, estimated_fixed_conversion")
      .eq("user_id", userId),
  ]);
  // The manual flow also works while a database upgrade is pending.
  if (error?.code === "42P01" || error?.code === "PGRST205") {
    return { closures, sources: [] as AutomaticClosureMetadata[] };
  }
  if (error) throw normalizeSupabasePersistenceError(error);

  const sources = data ?? [];
  const savedMonths = new Set(closures.map((closure) => closure.monthKey));
  for (const source of sources) {
    if (savedMonths.has(source.month_key)) continue;
    const snapshot = await loadAutomaticClosureSource(supabase, userId, source.month_key);
    const draft = buildAutomaticClosure(snapshot);
    closures.push(await persistAutomaticClosure(supabase, userId, draft));
  }
  return { closures: closures.sort((a, b) => b.monthKey.localeCompare(a.monthKey)), sources };
}

export async function updateAutomaticMonthlyClosure(
  supabase: SupabaseClient,
  userId: string,
  closure: MonthlyFinancialClosure,
) {
  const [source, transactions] = await Promise.all([
    loadAutomaticClosureSource(supabase, userId, closure.monthKey),
    loadConfirmedTransactions(supabase, userId, closure.monthKey),
  ]);
  const updated = buildAutomaticClosure(source, { closure, transactions });
  return persistAutomaticClosure(supabase, userId, updated, closure.version);
}

async function loadAutomaticClosureSource(supabase: SupabaseClient, userId: string, monthKey: string) {
  const { data, error } = await supabase.from("monthly_financial_closure_sources")
    .select("month_key, captured_at, dashboard, transactions, fixed_expenses, uyu_per_usd")
    .eq("user_id", userId)
    .eq("month_key", monthKey)
    .single();
  if (error) throw normalizeSupabasePersistenceError(error);
  return data as AutomaticClosureSource;
}

function persistAutomaticClosure(
  supabase: SupabaseClient,
  userId: string,
  closure: MonthlyFinancialClosure,
  expectedVersion?: number,
) {
  return mutateMonthlyFinancialClosure(supabase, "persist_automatic_monthly_financial_closure", {
    p_month_key: closure.monthKey,
    p_closure: monthlyFinancialClosureToPayload(userId, closure),
    p_expected_version: expectedVersion ?? null,
  });
}

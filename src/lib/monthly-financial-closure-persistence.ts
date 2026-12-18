import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type MonthlyFinancialClosure,
  type MonthlyFinancialClosureBusinessItem,
  type MonthlyFinancialClosurePortfolioItem,
  type MonthlyFinancialClosureSummary,
} from "./monthly-financial-closures";
import { normalizeSupabasePersistenceError } from "./supabase-persistence";
import { calculateFreedomProgressPercent, type WealthAsset } from "./finance";

type MonthlyFinancialClosureRow = {
  id?: unknown;
  month_key?: unknown;
  status?: unknown;
  version?: unknown;
  source_transaction_cutoff?: unknown;
  summary?: unknown;
  wealth_snapshot?: unknown;
  portfolio_snapshot?: unknown;
  businesses_snapshot?: unknown;
  note?: unknown;
  closed_at?: unknown;
  created_at?: unknown;
  updated_at?: unknown;
  automatic_captured_at?: unknown;
};

export type MonthlyFinancialClosurePayload = {
  user_id: string;
  month_key: string;
  status: MonthlyFinancialClosure["status"];
  version: number;
  source_transaction_cutoff: string;
  summary: MonthlyFinancialClosureSummary;
  wealth_snapshot: WealthAsset[];
  portfolio_snapshot: MonthlyFinancialClosurePortfolioItem[];
  businesses_snapshot: MonthlyFinancialClosureBusinessItem[];
  note: string;
};

export function monthlyFinancialClosureToPayload(
  userId: string,
  closure: MonthlyFinancialClosure,
): MonthlyFinancialClosurePayload {
  return {
    user_id: userId,
    month_key: closure.monthKey,
    status: closure.status,
    version: Math.max(1, Math.trunc(closure.version)),
    source_transaction_cutoff: closure.sourceTransactionCutoff,
    summary: normalizeSummary(closure.summary),
    wealth_snapshot: closure.wealthSnapshot,
    portfolio_snapshot: closure.portfolioSnapshot,
    businesses_snapshot: closure.businessesSnapshot,
    note: closure.note.trim(),
  };
}

export function monthlyFinancialClosureFromRow(
  row: MonthlyFinancialClosureRow,
): MonthlyFinancialClosure {
  return {
    id: stringValue(row.id) || undefined,
    monthKey: stringValue(row.month_key),
    status: row.status === "closed" ? "closed" : "draft",
    version: Math.max(1, numberValue(row.version)),
    sourceTransactionCutoff: stringValue(row.source_transaction_cutoff),
    summary: normalizeSummary(row.summary),
    wealthSnapshot: arrayValue<WealthAsset>(row.wealth_snapshot),
    portfolioSnapshot: arrayValue<MonthlyFinancialClosurePortfolioItem>(
      row.portfolio_snapshot,
    ),
    businessesSnapshot: arrayValue<MonthlyFinancialClosureBusinessItem>(
      row.businesses_snapshot,
    ),
    note: stringValue(row.note),
    closedAt: optionalString(row.closed_at),
    createdAt: optionalString(row.created_at),
    updatedAt: optionalString(row.updated_at),
    automaticCapturedAt: optionalString(row.automatic_captured_at),
  };
}

export async function loadMonthlyFinancialClosures(
  supabase: SupabaseClient,
  userId: string,
) {
  const { data, error } = await supabase
    .from("monthly_financial_closures")
    .select("*")
    .eq("user_id", userId)
    .order("month_key", { ascending: false });

  if (error) {
    throw normalizeSupabasePersistenceError(error);
  }

  return (data ?? [])
    .map((row) => monthlyFinancialClosureFromRow(row))
    .sort((left, right) => right.monthKey.localeCompare(left.monthKey));
}

export async function saveMonthlyFinancialClosureDraft(
  supabase: SupabaseClient,
  userId: string,
  closure: MonthlyFinancialClosure,
) {
  return mutateMonthlyFinancialClosure(
    supabase,
    "save_monthly_financial_closure_draft",
    {
      p_user_id: userId,
      p_month_key: closure.monthKey,
      p_closure: monthlyFinancialClosureToPayload(userId, {
        ...closure,
        status: "draft",
      }),
    },
  );
}

export async function closeMonthlyFinancialClosure(
  supabase: SupabaseClient,
  userId: string,
  closure: MonthlyFinancialClosure,
) {
  return mutateMonthlyFinancialClosure(
    supabase,
    "close_monthly_financial_closure",
    {
      p_user_id: userId,
      p_month_key: closure.monthKey,
      p_closure: monthlyFinancialClosureToPayload(userId, closure),
    },
  );
}

export async function reopenMonthlyFinancialClosure(
  supabase: SupabaseClient,
  userId: string,
  monthKey: string,
) {
  return mutateMonthlyFinancialClosure(
    supabase,
    "reopen_monthly_financial_closure",
    {
      p_user_id: userId,
      p_month_key: monthKey,
    },
  );
}

export async function mutateMonthlyFinancialClosure(
  supabase: SupabaseClient,
  functionName: string,
  args: Record<string, unknown>,
) {
  const { data, error } = await supabase.rpc(functionName, args);

  if (error) {
    throw normalizeSupabasePersistenceError(error);
  }

  const row = Array.isArray(data) ? data[0] : data;

  if (!row || typeof row !== "object") {
    throw new Error("Supabase no devolvio el cierre mensual guardado.");
  }

  return monthlyFinancialClosureFromRow(row as MonthlyFinancialClosureRow);
}

function normalizeSummary(value: unknown): MonthlyFinancialClosureSummary {
  const record = value && typeof value === "object" ? value as Record<string, unknown> : {};
  // Older summaries may contain a percentage based on net worth.
  // Recalculate with the invested capital and target saved for that month.
  const balances = {
    netWorth: numberValue(record.netWorth),
    investedCapital: numberValue(record.investedCapital),
    freedomNumber: numberValue(record.freedomNumber),
  };

  return {
    baseMonthlyIncome: numberValue(record.baseMonthlyIncome),
    extraIncome: numberValue(record.extraIncome),
    monthlyIncome: numberValue(record.monthlyIncome),
    monthlyExpenses: numberValue(record.monthlyExpenses),
    fixedExpensesOutsideNotes: numberValue(record.fixedExpensesOutsideNotes),
    monthlyResult: numberValue(record.monthlyResult),
    savingRate: numberValue(record.savingRate),
    investmentAmount: numberValue(record.investmentAmount),
    debtAdded: numberValue(record.debtAdded),
    ...(record.priorDebtPayments != null ? { priorDebtPayments: numberValue(record.priorDebtPayments) } : {}),
    debtBalance: numberValue(record.debtBalance),
    ...balances,
    freedomProgressPercent: calculateFreedomProgressPercent(
      balances.investedCapital,
      balances.freedomNumber,
    ),
  };
}

function arrayValue<T>(value: unknown) {
  return Array.isArray(value) ? value as T[] : [];
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function optionalString(value: unknown) {
  const normalized = stringValue(value);
  return normalized || undefined;
}

function numberValue(value: unknown) {
  const normalized = Number(value);
  return Number.isFinite(normalized) ? normalized : 0;
}

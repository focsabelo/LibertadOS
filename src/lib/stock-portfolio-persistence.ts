import type { SupabaseClient } from "@supabase/supabase-js";

import {
  normalizeStockPosition,
  type StockPosition,
} from "./stock-portfolio";
import { normalizeSupabasePersistenceError } from "./supabase-persistence";

type StockPositionRow = {
  id: unknown;
  ticker: unknown;
  name: unknown;
  asset_type: unknown;
  region: unknown;
  quantity: unknown;
  average_price: unknown;
  current_price: unknown;
  currency: unknown;
};

export function stockPositionFromRow(row: StockPositionRow): StockPosition {
  return normalizeStockPosition(row);
}

export function stockPositionToRow(
  userId: string,
  position: StockPosition,
) {
  const normalized = normalizeStockPosition(position);

  return {
    id: normalized.id,
    user_id: userId,
    ticker: normalized.ticker,
    name: normalized.name,
    asset_type: normalized.assetType,
    region: normalized.region,
    quantity: normalized.quantity,
    average_price: normalized.averagePrice,
    current_price: normalized.currentPrice,
    currency: normalized.currency,
  };
}

export async function loadStockPositions(
  supabase: SupabaseClient,
  userId: string,
) {
  const { data, error } = await supabase
    .from("stock_positions")
    .select(
      "id,ticker,name,asset_type,region,quantity,average_price,current_price,currency",
    )
    .eq("user_id", userId)
    .order("ticker", { ascending: true });

  if (error) {
    throw normalizeSupabasePersistenceError(error);
  }

  return (data ?? []).map((row) => stockPositionFromRow(row));
}

export async function saveStockPosition(
  supabase: SupabaseClient,
  userId: string,
  position: StockPosition,
) {
  const { data, error } = await supabase
    .from("stock_positions")
    .upsert(stockPositionToRow(userId, position), { onConflict: "id" })
    .select(
      "id,ticker,name,asset_type,region,quantity,average_price,current_price,currency",
    )
    .single();

  if (error) {
    throw normalizeSupabasePersistenceError(error);
  }

  return stockPositionFromRow(data);
}

export async function deleteStockPosition(
  supabase: SupabaseClient,
  userId: string,
  positionId: string,
) {
  const { error } = await supabase
    .from("stock_positions")
    .delete()
    .eq("id", positionId)
    .eq("user_id", userId);

  if (error) {
    throw normalizeSupabasePersistenceError(error);
  }
}

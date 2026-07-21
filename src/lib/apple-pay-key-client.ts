import type { SupabaseClient } from "@supabase/supabase-js";

export type ApplePayKeyStatus = {
  active: boolean;
  webhookUrl: string;
  tokenHint?: string;
  rotatedAt?: string;
  secret?: string;
};

export function loadApplePayKeyStatus(supabase: SupabaseClient) {
  return invokeApplePayKeyAction(supabase, "status");
}

export function rotateApplePayKey(supabase: SupabaseClient) {
  return invokeApplePayKeyAction(supabase, "rotate");
}

export function revokeApplePayKey(supabase: SupabaseClient) {
  return invokeApplePayKeyAction(supabase, "revoke");
}

async function invokeApplePayKeyAction(
  supabase: SupabaseClient,
  action: "status" | "rotate" | "revoke",
) {
  const { data, error } = await supabase.functions.invoke(
    "manage-apple-pay-key",
    { body: { action } },
  );

  if (error) throw normalizeApplePayKeyError(error);
  if (!data || typeof data !== "object") {
    throw new Error("Libertad OS recibio una respuesta invalida de Apple Pay.");
  }

  const record = data as Record<string, unknown>;
  const webhookUrl = stringValue(record.webhookUrl);
  if (!webhookUrl) {
    throw new Error("Falta la URL del Atajo de Apple Pay.");
  }
  const secret = action === "rotate" ? optionalString(record.secret) : undefined;
  if (action === "rotate" && !secret) {
    throw new Error("La clave nueva no pudo mostrarse. Volve a generarla.");
  }

  return {
    active: record.active === true,
    webhookUrl,
    tokenHint: optionalString(record.tokenHint),
    rotatedAt: optionalString(record.rotatedAt),
    secret,
  } satisfies ApplePayKeyStatus;
}

function normalizeApplePayKeyError(error: unknown) {
  if (error instanceof Error) return error;
  return new Error("No se pudo actualizar la clave de Apple Pay.");
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function optionalString(value: unknown) {
  return stringValue(value) || undefined;
}

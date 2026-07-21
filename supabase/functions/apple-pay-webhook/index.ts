import { createClient } from "@supabase/supabase-js";
import {
  nextPendingPurchaseReminderAt,
  sha256Hex,
} from "../../../src/lib/pending-purchases.ts";

type CaptureBody = {
  event_id?: unknown;
  occurred_at?: unknown;
  amount?: unknown;
  currency?: unknown;
  merchant?: unknown;
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Metodo no permitido." }, 405);
  }

  try {
    const bearerSecret = readBearerSecret(request);
    if (!bearerSecret) {
      return jsonResponse({ error: "Clave invalida o revocada." }, 401);
    }

    const supabaseUrl = requiredEnv("SUPABASE_URL");
    const serviceRoleKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");
    const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const secretHash = await sha256Hex(bearerSecret);
    const { data: credential, error: credentialError } = await serviceClient
      .from("apple_pay_webhook_credentials")
      .select("user_id")
      .eq("secret_hash", secretHash)
      .is("revoked_at", null)
      .maybeSingle();

    if (credentialError) throw credentialError;
    if (!credential?.user_id) {
      return jsonResponse({ error: "Clave invalida o revocada." }, 401);
    }

    const capture = normalizeCaptureBody(await readJsonBody(request));
    const nextReminderAt = nextPendingPurchaseReminderAt(
      new Date(capture.occurredAt),
    ).toISOString();
    const row = {
      user_id: credential.user_id,
      source: "apple_pay",
      external_event_id: capture.eventId,
      occurred_at: capture.occurredAt,
      amount: capture.amount ?? null,
      currency: capture.currency ?? null,
      merchant: capture.merchant ?? null,
      status: "pending",
      next_reminder_at: nextReminderAt,
    };
    const { data: created, error: insertError } = await serviceClient
      .from("pending_purchases")
      .insert(row)
      .select("id, status")
      .single();

    if (!insertError) {
      return jsonResponse(
        { id: created.id, status: created.status, created: true },
        201,
      );
    }

    if (insertError.code !== "23505") throw insertError;
    const { data: existing, error: existingError } = await serviceClient
      .from("pending_purchases")
      .select("id, status")
      .eq("user_id", credential.user_id)
      .eq("source", "apple_pay")
      .eq("external_event_id", capture.eventId)
      .single();
    if (existingError) throw existingError;

    return jsonResponse(
      { id: existing.id, status: existing.status, created: false },
      200,
    );
  } catch (error) {
    if (error instanceof RequestValidationError) {
      return jsonResponse({ error: error.message }, 422);
    }
    console.error("apple-pay-webhook", safeErrorCode(error));
    return jsonResponse({ error: "No se pudo registrar la compra." }, 500);
  }
});

function normalizeCaptureBody(body: CaptureBody) {
  const eventId = stringValue(body.event_id).toLowerCase();
  if (!UUID_PATTERN.test(eventId)) {
    throw new RequestValidationError("event_id debe ser un UUID valido.");
  }

  const occurredAt = normalizeOccurredAt(body.occurred_at);
  const amount = optionalAmount(body.amount);
  const currency = optionalCurrency(body.currency);
  const merchant = optionalMerchant(body.merchant);
  return { eventId, occurredAt, amount, currency, merchant };
}

function normalizeOccurredAt(value: unknown) {
  if (value === undefined || value === null || value === "") {
    return new Date().toISOString();
  }
  if (typeof value !== "string") {
    throw new RequestValidationError("occurred_at debe ser una fecha ISO 8601.");
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new RequestValidationError("occurred_at debe ser una fecha ISO 8601.");
  }
  return parsed.toISOString();
}

function optionalAmount(value: unknown) {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new RequestValidationError("amount debe ser un numero positivo.");
  }
  return value;
}

function optionalCurrency(value: unknown) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") {
    throw new RequestValidationError("currency debe ser texto.");
  }
  const currency = value.trim().toUpperCase();
  if (!currency) return undefined;
  if (!/^[A-Z0-9]{3,8}$/.test(currency)) {
    throw new RequestValidationError("currency debe tener entre 3 y 8 caracteres.");
  }
  return currency;
}

function optionalMerchant(value: unknown) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") {
    throw new RequestValidationError("merchant debe ser texto.");
  }
  const merchant = value.trim();
  if (!merchant) return undefined;
  if (merchant.length > 160) {
    throw new RequestValidationError("merchant no puede superar 160 caracteres.");
  }
  return merchant;
}

function readBearerSecret(request: Request) {
  const authorization = request.headers.get("Authorization") ?? "";
  const secret = authorization.replace(/^Bearer\s+/i, "").trim();
  return secret.length >= 32 && secret.length <= 512 ? secret : "";
}

async function readJsonBody(request: Request): Promise<CaptureBody> {
  try {
    const value = await request.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new RequestValidationError("El cuerpo JSON es invalido.");
    }
    return value as CaptureBody;
  } catch (error) {
    if (error instanceof RequestValidationError) throw error;
    throw new RequestValidationError("El cuerpo JSON es invalido.");
  }
}

function requiredEnv(name: string) {
  const value = Deno.env.get(name)?.trim();
  if (!value) throw new Error(`Missing ${name}`);
  return value;
}

function safeErrorCode(error: unknown) {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string") return code.slice(0, 80);
  }
  return error instanceof Error ? error.name : "unknown_error";
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

class RequestValidationError extends Error {}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

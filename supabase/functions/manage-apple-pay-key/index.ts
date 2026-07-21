import { createClient } from "@supabase/supabase-js";
import { sha256Hex } from "../../../src/lib/pending-purchases.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Metodo no permitido." }, 405);
  }

  try {
    const supabaseUrl = requiredEnv("SUPABASE_URL");
    const anonKey = requiredEnv("SUPABASE_ANON_KEY");
    const serviceRoleKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");
    const authorization = request.headers.get("Authorization") ?? "";
    const token = authorization.replace(/^Bearer\s+/i, "").trim();
    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const {
      data: { user },
      error: userError,
    } = await authClient.auth.getUser(token);

    if (userError || !user) {
      return jsonResponse({ error: "Usuario no autorizado." }, 401);
    }

    const body = await readJsonBody(request);
    const action = body.action;
    const webhookUrl = `${supabaseUrl.replace(/\/$/, "")}/functions/v1/apple-pay-webhook`;
    const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (action === "status") {
      const { data, error } = await serviceClient
        .from("apple_pay_webhook_credentials")
        .select("token_hint, revoked_at, rotated_at")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;

      return jsonResponse({
        active: Boolean(data && !data.revoked_at),
        tokenHint: data?.token_hint ?? undefined,
        rotatedAt: data?.rotated_at ?? undefined,
        webhookUrl,
      });
    }

    if (action === "rotate") {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      const secret = base64Url(bytes);
      const secretHash = await sha256Hex(secret);
      const rotatedAt = new Date().toISOString();
      const tokenHint = secret.slice(-6);
      const { error } = await serviceClient
        .from("apple_pay_webhook_credentials")
        .upsert({
          user_id: user.id,
          secret_hash: secretHash,
          token_hint: tokenHint,
          revoked_at: null,
          rotated_at: rotatedAt,
        });
      if (error) throw error;

      return jsonResponse({
        active: true,
        tokenHint,
        rotatedAt,
        webhookUrl,
        secret,
      });
    }

    if (action === "revoke") {
      const { error } = await serviceClient
        .from("apple_pay_webhook_credentials")
        .update({ revoked_at: new Date().toISOString() })
        .eq("user_id", user.id);
      if (error) throw error;

      return jsonResponse({ active: false, webhookUrl });
    }

    return jsonResponse({ error: "Accion invalida." }, 422);
  } catch (error) {
    console.error("manage-apple-pay-key", safeErrorCode(error));
    return jsonResponse({ error: "No se pudo administrar la clave." }, 500);
  }
});

function base64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function readJsonBody(request: Request) {
  try {
    return (await request.json()) as { action?: unknown };
  } catch {
    return {};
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

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

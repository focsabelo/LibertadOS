import { existsSync, readFileSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  loadApplePayKeyStatus,
  revokeApplePayKey,
  rotateApplePayKey,
} from "../src/lib/apple-pay-key-client";
import { sha256Hex } from "../src/lib/pending-purchases";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function equal(actual: unknown, expected: unknown, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${String(expected)}, received ${String(actual)}`);
  }
}

for (const directory of ["manage-apple-pay-key", "apple-pay-webhook"]) {
  const sourcePath = `supabase/functions/${directory}/index.ts`;
  const configPath = `supabase/functions/${directory}/deno.json`;
  assert(existsSync(sourcePath), `${directory} source exists`);
  assert(existsSync(configPath), `${directory} pins Deno dependencies`);
  const config = readFileSync(configPath, "utf8");
  assert(
    config.includes("npm:@supabase/supabase-js@2.108.2"),
    `${directory} pins the approved Supabase version`,
  );
}

const manageSource = readFileSync(
  "supabase/functions/manage-apple-pay-key/index.ts",
  "utf8",
);
assert(manageSource.includes("auth.getUser"), "key management validates the JWT");
assert(
  manageSource.includes("crypto.getRandomValues(new Uint8Array(32))"),
  "rotated keys contain 256 random bits",
);
assert(manageSource.includes('sha256Hex(secret)'), "plaintext keys are hashed");
for (const action of ["status", "rotate", "revoke"]) {
  assert(manageSource.includes(`"${action}"`), `management supports ${action}`);
}
assert(
  /action === "rotate"[\s\S]*secret/.test(manageSource) &&
    !/action === "status"[\s\S]{0,350}secret,/.test(manageSource),
  "only rotation returns the plaintext secret",
);

const webhookSource = readFileSync(
  "supabase/functions/apple-pay-webhook/index.ts",
  "utf8",
);
for (const required of [
  "Authorization",
  "sha256Hex",
  "revoked_at",
  "event_id",
  "occurred_at",
  "nextPendingPurchaseReminderAt",
  "pending_purchases",
  "23505",
]) {
  assert(webhookSource.includes(required), `webhook includes ${required}`);
}
for (const status of [201, 200, 401, 422]) {
  assert(webhookSource.includes(String(status)), `webhook handles HTTP ${status}`);
}
assert(
  !webhookSource.includes("body.user_id") &&
    !webhookSource.includes("body.status") &&
    !webhookSource.includes("body.next_reminder_at"),
  "shortcut cannot choose owner, state or schedule",
);
assert(
  !manageSource.includes("console.log") && !webhookSource.includes("console.log"),
  "Apple Pay functions never log secrets or financial request bodies",
);

const supabaseConfig = readFileSync("supabase/config.toml", "utf8");
for (const functionName of ["manage-apple-pay-key", "apple-pay-webhook"]) {
  assert(
    supabaseConfig.includes(`[functions.${functionName}]`) &&
      supabaseConfig.includes("verify_jwt = false"),
    `${functionName} performs its own authorization`,
  );
}

const senderSource = readFileSync(
  "supabase/functions/send-push-reminders/index.ts",
  "utf8",
);
for (const [sourcePath, imports] of Object.entries({
  "src/lib/pending-purchase-persistence.ts": ["./pending-purchases.ts"],
  "src/lib/notification-persistence.ts": ["./notification-reminders.ts"],
})) {
  const source = readFileSync(sourcePath, "utf8");
  for (const importPath of imports) {
    assert(
      source.includes(`from "${importPath}"`),
      `${sourcePath} uses explicit TypeScript extensions for Deno bundling`,
    );
  }
}
const pendingPurchaseSource = readFileSync(
  "src/lib/pending-purchases.ts",
  "utf8",
);
assert(
  pendingPurchaseSource.includes("export type PendingPurchaseNoteDraft") &&
    !pendingPurchaseSource.includes('from "./financial-notes'),
  "Edge-compatible pending-purchase helpers do not load the frontend Notes module tree",
);
const pendingPersistenceSource = readFileSync(
  "src/lib/pending-purchase-persistence.ts",
  "utf8",
);
assert(
  pendingPersistenceSource.includes("type PendingPurchaseNoteInput") &&
    !pendingPersistenceSource.includes('from "./financial-notes'),
  "pending-purchase persistence uses the isolated analyzed-note input type",
);
const senderConfig = readFileSync(
  "supabase/functions/send-push-reminders/deno.json",
  "utf8",
);
assert(
  !senderConfig.includes('"../../../src/lib/notification-reminders":'),
  "the sender does not duplicate TypeScript extensions through its import map",
);
for (const required of [
  "sendPendingPurchaseReminders",
  "loadDuePendingPurchases",
  "pendingPurchaseReminderKey",
  "completePendingPurchaseReminder",
  "releasePendingPurchaseReminder",
]) {
  assert(senderSource.includes(required), `scheduled sender includes ${required}`);
}
assert(
  senderSource.includes("Tenes una compra pendiente de registrar") &&
    senderSource.includes("/?pendingPurchase=") &&
    senderSource.includes("#notas") &&
    senderSource.includes("tag: reminderKey"),
  "pending push uses private copy and a direct Notes link",
);
assert(
  !senderSource.includes("purchase.merchant") &&
    !senderSource.includes("purchase.amount"),
  "pending push never interpolates financial fields",
);

const workerSource = readFileSync("public/sw.js", "utf8");
assert(
  workerSource.includes("pendingPurchase") &&
    workerSource.includes("UUID_PATTERN") &&
    workerSource.includes("searchParams"),
  "service worker validates the pending-purchase deep link",
);
assert(
  workerSource.includes('parsed.hash === "#notas"'),
  "pending-purchase queries are only accepted for Notes",
);

const applePaySettingsPath =
  "src/components/libertad-dashboard/apple-pay-settings-panel.tsx";
const pendingPanelPath =
  "src/components/financial-notes/pending-purchases-panel.tsx";
assert(existsSync(applePaySettingsPath), "Apple Pay settings panel exists");
assert(existsSync(pendingPanelPath), "pending purchases panel exists");

const settingsSource = readFileSync(applePaySettingsPath, "utf8");
for (const label of [
  "Apple Pay",
  "Generar clave",
  "Reemplazar clave",
  "Revocar clave",
  "Se muestra una sola vez",
  "Copiar URL",
  "UUID",
  "fecha actual",
  "POST",
  "Authorization",
  "Bearer",
]) {
  assert(settingsSource.includes(label), `Apple Pay settings includes ${label}`);
}
assert(
  settingsSource.includes("rotateApplePayKey") &&
    settingsSource.includes("revokeApplePayKey") &&
    !settingsSource.includes("localStorage"),
  "settings rotate or revoke without persisting the plaintext secret",
);

const pendingPanelSource = readFileSync(pendingPanelPath, "utf8");
assert(
  pendingPanelSource.includes("Compras pendientes") &&
    pendingPanelSource.includes("Registrar en Notas"),
  "Notes exposes the required pending-purchase action",
);
assert(
  !pendingPanelSource.includes("Descartar") &&
    !pendingPanelSource.includes("Marcar como resuelto"),
  "pending purchases have no manual resolution shortcut",
);

const notesSource = readFileSync("src/components/financial-notes-module.tsx", "utf8");
for (const required of [
  "PendingPurchasesPanel",
  "loadPendingPurchases",
  "pendingPurchaseNoteDraft",
  "createPendingPurchaseNote",
  "pendingPurchaseId",
  "linkedNoteId",
]) {
  assert(notesSource.includes(required), `Notes integration includes ${required}`);
}
assert(
  notesSource.includes('searchParams.get("pendingPurchase")'),
  "Notes selects a purchase from the push deep link",
);

const lazySource = readFileSync(
  "src/components/libertad-dashboard/lazy-sections.tsx",
  "utf8",
);
const dashboardSource = readFileSync("src/components/libertad-dashboard.tsx", "utf8");
assert(
  lazySource.includes("ApplePaySettingsPanel") &&
    dashboardSource.includes("<ApplePaySettingsPanel") &&
    dashboardSource.indexOf("<NotificationSettingsPanel") <
      dashboardSource.indexOf("<ApplePaySettingsPanel"),
  "Configuration loads Apple Pay controls after notifications",
);

async function run() {
  equal(
    await sha256Hex("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    "SHA-256 helper returns lowercase hex",
  );

  const actions: string[] = [];
  const client = {
    functions: {
      async invoke(_name: string, options: { body: { action: string } }) {
        actions.push(options.body.action);
        if (options.body.action === "rotate") {
          return {
            data: {
              active: true,
              tokenHint: "abc123",
              webhookUrl: "https://example.supabase.co/functions/v1/apple-pay-webhook",
              secret: "one-time-secret",
            },
            error: null,
          };
        }
        return {
          data: {
            active: options.body.action === "status",
            tokenHint: options.body.action === "status" ? "abc123" : undefined,
            webhookUrl: "https://example.supabase.co/functions/v1/apple-pay-webhook",
          },
          error: null,
        };
      },
    },
  } as unknown as SupabaseClient;

  const status = await loadApplePayKeyStatus(client);
  const rotated = await rotateApplePayKey(client);
  const revoked = await revokeApplePayKey(client);
  equal(actions.join(","), "status,rotate,revoke", "client sends exact actions");
  equal(status.active, true, "status normalizes active credentials");
  equal(rotated.secret, "one-time-secret", "rotation exposes its one-time secret");
  equal(revoked.active, false, "revocation clears active state");
}

void run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

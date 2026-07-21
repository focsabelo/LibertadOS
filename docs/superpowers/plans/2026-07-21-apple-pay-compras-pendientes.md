# Apple Pay Pending Purchases Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Crear una compra pendiente privada con una sola solicitud del Atajo de Apple Pay, recordarla por Web Push cada dos horas entre 08:00 y 00:00, y resolverla atomicamente al confirmar su nota vinculada.

**Architecture:** Un modulo puro calcula horarios y transforma filas; una migracion agrega compras, credenciales hasheadas y RPC atomicas; dos Edge Functions separan la gestion autenticada de la clave y la captura publica limitada; el remitente Web Push existente procesa compras vencidas cada cinco minutos. Configuracion prepara el Atajo y Notas ofrece el unico camino de resolucion mediante confirmacion explicita.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript 5, Supabase Postgres/RLS/Cron/Edge Functions, Web Push/VAPID, service worker, Node regression scripts.

## Global Constraints

- Zona horaria: `America/Montevideo`.
- Franja activa: `08:00` inclusive a `00:00` exclusiva.
- Primer aviso: dos horas despues de `occurred_at`, ajustado a la franja activa.
- Repeticion: dos horas despues de cada entrega exitosa mientras `status = 'pending'`.
- La automatizacion de Apple Pay realiza una unica solicitud HTTP por pago.
- `amount`, `currency` y `merchant` son opcionales; `external_event_id` es obligatorio e idempotente.
- La clave del Atajo tiene 256 bits, se muestra una sola vez y solo se persiste como SHA-256.
- El payload Push no incluye monto, comercio, nota ni contenido financiero.
- Solo confirmar una nota vinculada con al menos un gasto real confirmable resuelve la compra.
- Toda tabla privada habilita RLS; el cliente no puede cambiar directamente estado, propietario o calendario.
- No exponer claves privadas con prefijo `NEXT_PUBLIC_` ni registrar secretos o cuerpos financieros.
- Preservar los cambios locales ya presentes. No incluirlos en commits; omitir el commit de una tarea si un archivo solapado no puede aislarse con seguridad.
- La migracion nueva debe ejecutarse en Supabase y las Edge Functions deben desplegarse antes de probar el iPhone.

## File Map

- `src/lib/pending-purchases.ts`: tipos, normalizacion, calendario de dos horas y plantilla de nota.
- `src/lib/pending-purchase-persistence.ts`: mapeo de filas, lectura RLS, RPC de vinculacion y adaptadores de reclamo del servidor.
- `src/lib/apple-pay-key-client.ts`: invocaciones autenticadas de estado, rotacion y revocacion de la clave.
- `src/components/libertad-dashboard/apple-pay-settings-panel.tsx`: configuracion del Atajo y revelado unico de la clave.
- `src/components/financial-notes/pending-purchases-panel.tsx`: lista compacta y accion `Registrar en Notas`.
- `src/components/financial-notes-module.tsx`: carga, enlace profundo, creacion de nota y resolucion posterior a la confirmacion.
- `src/lib/supabase-persistence.ts`: selecciona el RPC normal o el RPC que tambien resuelve una compra.
- `supabase/migrations/20260721150000_create_pending_apple_pay_purchases.sql`: tablas, RLS, indices, RPC y Cron cada cinco minutos.
- `supabase/functions/manage-apple-pay-key/*`: estado, rotacion y revocacion autenticados.
- `supabase/functions/apple-pay-webhook/*`: captura idempotente desde el Atajo.
- `supabase/functions/send-push-reminders/index.ts`: reclamo y envio de compras vencidas.
- `public/sw.js`: valida el enlace profundo `pendingPurchase` sin ampliar rutas permitidas.
- `tests/pending-purchases-regression.ts`: calendario, normalizacion y plantilla.
- `tests/pending-purchase-persistence-regression.ts`: filas, migracion, RLS y RPC.
- `tests/apple-pay-push-regression.ts`: Edge Functions, privacidad, Cron, service worker e interfaz.
- `package.json`, `supabase/config.toml`, `README.md`, `CHANGELOG.md`: pruebas, despliegue y operacion.

---

### Task 1: Dominio puro y calendario de recordatorios

**Files:**
- Create: `src/lib/pending-purchases.ts`
- Create: `tests/pending-purchases-regression.ts`
- Modify: `package.json`

**Interfaces:**
- Produces: `PendingPurchase`, `PendingPurchaseStatus`, `PendingPurchaseRow`, `pendingPurchaseFromRow(row)`, `nextPendingPurchaseReminderAt(reference, timeZone?)`, `pendingPurchaseReminderKey(purchase)`, `pendingPurchaseNoteDraft(purchase, noteId, now?)`.
- Consumes later: persistence, webhook, sender and Notes UI import these exact names.

- [ ] **Step 1: Write the failing schedule and model tests**

Create `tests/pending-purchases-regression.ts` with these fixed expectations:

```ts
import {
  nextPendingPurchaseReminderAt,
  pendingPurchaseFromRow,
  pendingPurchaseNoteDraft,
  pendingPurchaseReminderKey,
} from "../src/lib/pending-purchases";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
function equal(actual: unknown, expected: unknown, message: string) {
  if (actual !== expected) throw new Error(`${message}: ${actual} !== ${expected}`);
}

equal(
  nextPendingPurchaseReminderAt(new Date("2026-07-21T13:15:00Z")).toISOString(),
  "2026-07-21T15:15:00.000Z",
  "10:15 Montevideo advances to 12:15",
);
equal(
  nextPendingPurchaseReminderAt(new Date("2026-07-22T01:30:00Z")).toISOString(),
  "2026-07-22T11:00:00.000Z",
  "22:30 Montevideo resumes at 08:00 next day",
);
equal(
  nextPendingPurchaseReminderAt(new Date("2026-07-22T02:45:00Z")).toISOString(),
  "2026-07-22T11:00:00.000Z",
  "23:45 Montevideo resumes at 08:00 next day",
);

const purchase = pendingPurchaseFromRow({
  id: "00000000-0000-4000-8000-000000000010",
  user_id: "00000000-0000-4000-8000-000000000001",
  source: "apple_pay",
  external_event_id: "00000000-0000-4000-8000-000000000020",
  occurred_at: "2026-07-21T18:30:00Z",
  amount: null,
  currency: null,
  merchant: "",
  status: "pending",
  next_reminder_at: "2026-07-21T20:30:00Z",
  notification_sequence: 0,
});
equal(purchase.amount, undefined, "null amount stays unknown");
equal(purchase.merchant, undefined, "blank merchant stays unknown");
equal(
  pendingPurchaseReminderKey(purchase),
  `pending-purchase:${purchase.id}:0`,
  "each occurrence has a stable key",
);

const note = pendingPurchaseNoteDraft(
  { ...purchase, amount: 1250.5, currency: "UYU", merchant: "Almacen" },
  "00000000-0000-4000-8000-000000000030",
  new Date("2026-07-21T19:00:00Z"),
);
equal(note.folder, "Gastos", "pending purchases create expense notes");
assert(note.body.includes("1250.5 UYU") && note.body.includes("Almacen"), "known fields prefill the note");
assert(note.confirmedTransactionIds.length === 0, "templates never self-confirm");
```

- [ ] **Step 2: Add the test to the focused command and verify RED**

Append the compiled file to `test:notifications` immediately after the existing notification domain test.

Run: `npm run test:notifications`

Expected: FAIL with `Cannot find module '../src/lib/pending-purchases'`.

- [ ] **Step 3: Implement the minimal pure module**

Use the exact public shape:

```ts
export type PendingPurchaseStatus = "pending" | "resolved";

export type PendingPurchase = {
  id: string;
  userId: string;
  source: "apple_pay";
  externalEventId: string;
  occurredAt: string;
  amount?: number;
  currency?: string;
  merchant?: string;
  status: PendingPurchaseStatus;
  nextReminderAt: string;
  lastNotifiedAt?: string;
  notificationSequence: number;
  reminderClaimedAt?: string;
  linkedNoteId?: string;
  resolvedAt?: string;
};

export function pendingPurchaseReminderKey(purchase: PendingPurchase) {
  return `pending-purchase:${purchase.id}:${purchase.notificationSequence}`;
}
```

Implement timezone conversion with `Intl.DateTimeFormat(..., { timeZone: "America/Montevideo", hourCycle: "h23" })`. Add two hours to the absolute reference, inspect the resulting local parts, and move local times from 00:00 through 07:59 to 08:00 through an offset-aware `zonedDateTimeToUtc` helper. Do not use server-local getters.

`pendingPurchaseNoteDraft` returns a complete `FinancialNote` with folder `Gastos`, currency from the purchase or `UYU`, movement date from `occurredAt`, no analysis, no confirmed IDs, and one of these bodies:

```text
Gaste 1250.5 UYU en Almacen con Apple Pay.
```

or, when amount is unknown:

```text
Compra con Apple Pay.
Monto: [completar]
Comercio: [completar]
```

- [ ] **Step 4: Verify GREEN and existing parser compatibility**

Run: `npm run test:notifications`

Expected: PASS.

Run: `npm run test:parser`

Expected: PASS.

- [ ] **Step 5: Commit only isolated files when safe**

```bash
git add src/lib/pending-purchases.ts tests/pending-purchases-regression.ts
git diff --cached --check
git commit -m "feat: model Apple Pay pending purchases"
```

Do not stage `package.json` if its pre-existing changes cannot be separated safely; leave it uncommitted and report it.

### Task 2: Esquema privado, RPC atomicas y persistencia

**Files:**
- Create: `supabase/migrations/20260721150000_create_pending_apple_pay_purchases.sql`
- Create: `src/lib/pending-purchase-persistence.ts`
- Create: `tests/pending-purchase-persistence-regression.ts`
- Modify: `src/lib/supabase-persistence.ts`
- Modify: `package.json`

**Interfaces:**
- Produces SQL: `create_pending_purchase_note`, `confirm_financial_note_and_resolve_purchase`, `claim_due_pending_purchases`, `complete_pending_purchase_reminder`, `release_pending_purchase_reminder`.
- Produces TypeScript: `loadPendingPurchases`, `createPendingPurchaseNote`, `loadDuePendingPurchases`, `completePendingPurchaseReminder`, `releasePendingPurchaseReminder`.
- Extends: `confirmFinancialNoteWithTransactions(..., options?: { pendingPurchaseId?: string })`.

- [ ] **Step 1: Write failing mapping and migration tests**

Create assertions that require:

```ts
const migration = readFileSync(
  "supabase/migrations/20260721150000_create_pending_apple_pay_purchases.sql",
  "utf8",
);
for (const table of ["pending_purchases", "apple_pay_webhook_credentials"]) {
  assert(migration.includes(`create table public.${table}`), `creates ${table}`);
  assert(migration.includes(`alter table public.${table} enable row level security`), `${table} enables RLS`);
}
assert(migration.includes("unique (user_id, source, external_event_id)"), "webhook events are idempotent");
assert(migration.includes("unique (linked_note_id)"), "one note cannot resolve two purchases");
assert(migration.includes("grant select on public.pending_purchases to authenticated"), "client only reads purchases");
assert(!migration.includes("grant update on public.pending_purchases to authenticated"), "client cannot resolve directly");
for (const rpc of [
  "create_pending_purchase_note",
  "confirm_financial_note_and_resolve_purchase",
  "claim_due_pending_purchases",
  "complete_pending_purchase_reminder",
  "release_pending_purchase_reminder",
]) assert(migration.includes(`function public.${rpc}`), `creates ${rpc}`);
assert(migration.includes("*/5 * * * *"), "Cron runs every five minutes");
```

Also round-trip a complete row through `pendingPurchaseFromRow`, and exercise `loadPendingPurchases` against the repository's chainable Supabase test double to prove it selects `status = 'pending'` ordered by `occurred_at desc`.

- [ ] **Step 2: Run and verify RED**

Run: `npm run test:notifications`

Expected: FAIL because the migration and persistence module do not exist.

- [ ] **Step 3: Implement the migration**

Create both tables with these essential constraints:

```sql
create table public.pending_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null default 'apple_pay' check (source = 'apple_pay'),
  external_event_id uuid not null,
  occurred_at timestamptz not null default now(),
  amount numeric check (amount is null or amount > 0),
  currency text check (currency is null or char_length(currency) between 3 and 8),
  merchant text check (merchant is null or char_length(merchant) <= 160),
  status text not null default 'pending' check (status in ('pending', 'resolved')),
  next_reminder_at timestamptz not null,
  last_notified_at timestamptz,
  notification_sequence integer not null default 0 check (notification_sequence >= 0),
  reminder_claimed_at timestamptz,
  linked_note_id uuid references public.financial_notes(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, source, external_event_id),
  unique (linked_note_id),
  check ((status = 'pending' and resolved_at is null) or (status = 'resolved' and resolved_at is not null))
);

create table public.apple_pay_webhook_credentials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  secret_hash text not null check (secret_hash ~ '^[0-9a-f]{64}$'),
  token_hint text not null check (char_length(token_hint) <= 16),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  rotated_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

Enable RLS on both. Give authenticated users only `select` on `pending_purchases` with `auth.uid() = user_id`; do not grant table access to credentials. Add indexes for `(status, next_reminder_at)` and `(user_id, status, occurred_at desc)`.

`create_pending_purchase_note` must be `security definer` with `set search_path = public`, an explicit non-null `auth.uid() = p_user_id` check and execution granted only to `authenticated`. It locks the owned pending purchase, returns its existing `linked_note_id` when present, calls `save_financial_note_draft` for the supplied note UUID, body and analysis, updates `linked_note_id`, and returns the note UUID. This validated function is the only authenticated write path because direct table updates remain ungranted.

`confirm_financial_note_and_resolve_purchase` uses the same hardened `security definer`, fixed search path and auth check. It must validate ownership/link/status and verify `p_transactions` contains at least one item with `type = 'gasto'`, `intent = 'real'` and `ignored = false`; then call the current `confirm_financial_note` signature and update the purchase to `resolved` in the same SQL transaction.

The three service RPCs must claim with `for update skip locked`, allow stale claims after ten minutes, and only complete or release a row when the supplied claim timestamp still matches. Reschedule Cron job `libertad-push-reminders` to `*/5 * * * *` using the same Vault URL and `x-cron-secret` contract.

- [ ] **Step 4: Implement typed persistence**

Expose:

```ts
export async function loadPendingPurchases(
  supabase: SupabaseClient,
  userId: string,
): Promise<PendingPurchase[]>;

export async function createPendingPurchaseNote(
  supabase: SupabaseClient,
  userId: string,
  purchaseId: string,
  note: FinancialNote,
): Promise<string>;
```

The read query selects only pending rows owned by `userId` and orders newest first. The RPC adapter sends the same note fields as `financialNoteRpcPayload`, including the parser analysis already calculated for the template and empty confirmed IDs.

Change `confirmFinancialNoteWithTransactions` to choose `confirm_financial_note_and_resolve_purchase` only when `options.pendingPurchaseId` is present; normal notes must continue calling `confirm_financial_note` unchanged.

- [ ] **Step 5: Verify focused and persistence regressions**

Run: `npm run test:notifications`

Expected: PASS.

Run: `npm run test:parser`

Expected: PASS, especially atomic note confirmation and Supabase mappings.

- [ ] **Step 6: Commit the new schema slice when safe**

```bash
git add supabase/migrations/20260721150000_create_pending_apple_pay_purchases.sql src/lib/pending-purchase-persistence.ts tests/pending-purchase-persistence-regression.ts
git diff --cached --check
git commit -m "feat: persist Apple Pay pending purchases"
```

Leave overlapping edits in `src/lib/supabase-persistence.ts` and `package.json` unstaged if they include pre-existing work.

### Task 3: Clave revocable y webhook de una sola solicitud

**Files:**
- Create: `src/lib/apple-pay-key-client.ts`
- Create: `supabase/functions/manage-apple-pay-key/index.ts`
- Create: `supabase/functions/manage-apple-pay-key/deno.json`
- Create: `supabase/functions/apple-pay-webhook/index.ts`
- Create: `supabase/functions/apple-pay-webhook/deno.json`
- Create: `tests/apple-pay-push-regression.ts`
- Modify: `supabase/config.toml`
- Modify: `package.json`

**Interfaces:**
- HTTP authenticated: `manage-apple-pay-key` with `{ action: "status" | "rotate" | "revoke" }`.
- HTTP shortcut: `apple-pay-webhook` with bearer secret and `{ event_id, occurred_at?, amount?, currency?, merchant? }`.
- Client: `loadApplePayKeyStatus`, `rotateApplePayKey`, `revokeApplePayKey`.

- [ ] **Step 1: Write failing source and contract tests**

Assert both function directories and pinned Deno configs exist. For management, require `auth.getUser`, `crypto.getRandomValues(new Uint8Array(32))`, `crypto.subtle.digest("SHA-256"`, status/rotate/revoke branches, and a response that returns `secret` only from rotate. For capture, require bearer parsing, SHA-256 lookup, `revoked_at` filtering, UUID/amount/text validation, `nextPendingPurchaseReminderAt`, idempotent upsert/select, and status codes 201/200/401/422.

Assert neither function logs `request.json()` output, secret, amount, merchant or service-role value.

- [ ] **Step 2: Verify RED**

Run: `npm run test:notifications`

Expected: FAIL because both Edge Functions and the client adapter are absent.

- [ ] **Step 3: Implement authenticated key management**

Use a public `verify_jwt = false` function that validates the bearer JWT itself with `auth.getUser`. For rotate:

```ts
const bytes = crypto.getRandomValues(new Uint8Array(32));
const secret = base64Url(bytes);
const secretHash = await sha256Hex(secret);
await serviceClient.from("apple_pay_webhook_credentials").upsert({
  user_id: user.id,
  secret_hash: secretHash,
  token_hint: secret.slice(-6),
  revoked_at: null,
  rotated_at: new Date().toISOString(),
});
```

Return `{ active: true, tokenHint, webhookUrl, secret }` only from rotate. Status returns metadata and URL without `secret`; revoke sets `revoked_at` and returns `{ active: false, webhookUrl }`. Use one generic unauthorized response.

- [ ] **Step 4: Implement the capture webhook**

Validate before database insertion:

```ts
type CaptureBody = {
  event_id?: unknown;
  occurred_at?: unknown;
  amount?: unknown;
  currency?: unknown;
  merchant?: unknown;
};
```

Accept only canonical UUID `event_id`; use server time when `occurred_at` is absent or invalid only by omission, not when malformed; accept finite positive amount; uppercase currency up to 8 characters; trim merchant to non-empty and reject over 160 characters. Hash the bearer secret and select one non-revoked credential. Insert with the credential's `user_id`, never a body user ID.

Use `(user_id, source, external_event_id)` conflict handling. A new row returns sanitized `{ id, status: "pending", created: true }` with 201. A conflict loads the existing owned row and returns `{ id, status, created: false }` with 200 without changing dates.

- [ ] **Step 5: Implement the browser adapter and function config**

`apple-pay-key-client.ts` invokes the management function and normalizes errors to Spanish. Add:

```toml
[functions.manage-apple-pay-key]
verify_jwt = false

[functions.apple-pay-webhook]
verify_jwt = false
```

Pin `@supabase/supabase-js` to `2.108.2` in both `deno.json` files.

- [ ] **Step 6: Verify contracts**

Run: `npm run test:notifications`

Expected: PASS.

Run: `npx tsc --noEmit`

Expected: PASS; Deno sources remain excluded by the existing `supabase/functions/**` rule.

- [ ] **Step 7: Commit only new files when safe**

```bash
git add src/lib/apple-pay-key-client.ts supabase/functions/manage-apple-pay-key supabase/functions/apple-pay-webhook tests/apple-pay-push-regression.ts
git diff --cached --check
git commit -m "feat: accept authenticated Apple Pay captures"
```

Keep `supabase/config.toml` and `package.json` unstaged if their existing changes cannot be isolated.

### Task 4: Entrega Web Push cada dos horas

**Files:**
- Modify: `supabase/functions/send-push-reminders/index.ts`
- Modify: `src/lib/pending-purchase-persistence.ts`
- Modify: `public/sw.js`
- Modify: `tests/apple-pay-push-regression.ts`
- Modify: `tests/notification-persistence-regression.ts`

**Interfaces:**
- Consumes: claim/complete/release RPC adapters and `nextPendingPurchaseReminderAt`.
- Produces: `sendPendingPurchaseReminders(serviceClient, now)` within the Edge Function.
- Payload: `{ title, body, url, tag }` with a UUID deep link and no financial fields.

- [ ] **Step 1: Add failing sender and service-worker assertions**

Require the scheduled path to call `sendPendingPurchaseReminders`. Assert it claims due rows, loads active subscriptions per user, uses `pendingPurchaseReminderKey`, records each delivery, completes after any success, releases after total failure, and deactivates 404/410 endpoints.

Require exact private copy and URL shape:

```ts
assert(edge.includes("Tenes una compra pendiente de registrar"), "copy is generic");
assert(edge.includes("/?pendingPurchase="), "push links to one pending purchase");
assert(!edge.includes("purchase.merchant") && !edge.includes("purchase.amount"), "payload is private");
```

Require `public/sw.js` to allow only `pendingPurchase=<uuid>` as a search parameter when the hash is `#notas`, rejecting other query names or invalid UUIDs.

- [ ] **Step 2: Verify RED**

Run: `npm run test:notifications`

Expected: FAIL because scheduled delivery does not process pending purchases.

- [ ] **Step 3: Implement server claim adapters**

Add exact adapters:

```ts
export async function loadDuePendingPurchases(supabase: SupabaseClient, now: string) {
  const { data, error } = await supabase.rpc("claim_due_pending_purchases", {
    p_now: now,
    p_limit: 100,
  });
  if (error) throw normalizeError(error);
  return (data ?? []).map((row) => pendingPurchaseFromRow(row));
}
```

Completion sends purchase ID, claim timestamp, sent time and `nextPendingPurchaseReminderAt(sentAt)`. Release sends purchase ID and matching claim timestamp. Never update rows directly from the browser.

- [ ] **Step 4: Extend scheduled delivery**

Call the existing general reminder path and the new pending-purchase path from scheduled mode. For each claimed purchase:

1. Load active subscriptions for its user.
2. Release immediately if none exist.
3. Create reminder key `pending-purchase:<id>:<sequence>`.
4. Claim one `notification_deliveries` row per subscription using that key.
5. Send generic payload to every subscription.
6. Complete each delivery result and deactivate 404/410 endpoints.
7. Complete the purchase occurrence when at least one delivery succeeds; otherwise release its claim.

Use tag `pending-purchase:<id>` and URL `/?pendingPurchase=<id>#notas`. Do not group separate purchases into a payload that loses the direct link.

- [ ] **Step 5: Harden service-worker URL validation**

Keep pathname `/` and existing allowed hashes. Permit zero query parameters for existing links. Permit exactly one `pendingPurchase` parameter only for `#notas`, and validate it against the canonical UUID regex. Return `/#configuracion` for every invalid combination.

- [ ] **Step 6: Verify retries, privacy and existing reminders**

Run: `npm run test:notifications`

Expected: PASS, including existing six reminder categories.

Run: `npx tsc --noEmit`

Expected: PASS.

- [ ] **Step 7: Commit only if overlapping push files can be isolated**

Review `git diff` per file. Since the sender and worker already contain local work, do not commit them if staging would include unrelated changes. Commit only safely isolated test or persistence files and report the rest.

### Task 5: Configuracion del Atajo y cierre desde Notas

**Files:**
- Create: `src/components/libertad-dashboard/apple-pay-settings-panel.tsx`
- Create: `src/components/financial-notes/pending-purchases-panel.tsx`
- Modify: `src/components/libertad-dashboard/lazy-sections.tsx`
- Modify: `src/components/libertad-dashboard.tsx`
- Modify: `src/components/financial-notes-module.tsx`
- Modify: `src/lib/supabase-persistence.ts`
- Modify: `tests/apple-pay-push-regression.ts`
- Modify: `tests/navigation-modules-regression.ts`

**Interfaces:**
- `ApplePaySettingsPanel({ supabase }: { supabase: SupabaseClient })`.
- `PendingPurchasesPanel({ purchases, selectedPurchaseId, busyPurchaseId, onRegister })`.
- `confirmFinancialNoteWithTransactions` receives optional pending purchase ID.

- [ ] **Step 1: Add failing UI source regressions**

Require Configuracion to render `ApplePaySettingsPanel` after notification controls. Require labels `Apple Pay`, `Generar clave`, `Reemplazar clave`, `Revocar clave`, `Se muestra una sola vez`, `Copiar URL` and steps mentioning UUID, fecha actual, POST and `Authorization: Bearer`.

Require Notas to render `PendingPurchasesPanel`, load pending rows, recognize `pendingPurchase` from the URL, call `createPendingPurchaseNote`, use `Registrar en Notas`, and pass `pendingPurchaseId` only when the selected note is linked.

- [ ] **Step 2: Verify RED**

Run: `npm run test:notifications`

Expected: FAIL on missing panels and integration.

- [ ] **Step 3: Implement the Apple Pay settings panel**

On mount call `loadApplePayKeyStatus`. Keep the newly rotated `secret` only in React state and clear it when the panel unmounts or revoke succeeds. Never persist it in localStorage, URL, console or Supabase browser tables.

Render the exact Shortcut recipe:

1. Crear automatizacion personal para la transaccion de Apple Pay y elegir ejecucion inmediata.
2. Generar un UUID nuevo en cada ejecucion.
3. Obtener la fecha actual y formatearla como ISO 8601.
4. Usar `Obtener contenido de URL`, metodo POST y cuerpo JSON con `event_id` y `occurred_at`.
5. Agregar `Authorization` con valor `Bearer <clave>`.

Copy buttons use `navigator.clipboard.writeText` only after explicit clicks and confirm success through `aria-live`.

- [ ] **Step 4: Implement the pending-purchase panel**

Show newest first with local `es-UY` date/time. Display amount/currency and merchant only inside the authenticated app. Every row has one action `Registrar en Notas`; there is no discard or manual resolve action. Highlight `selectedPurchaseId` from the deep link and provide an element ID suitable for focus/scroll.

- [ ] **Step 5: Integrate note creation and atomic resolution**

In `FinancialNotesModule`:

1. Load `loadPendingPurchases(supabase, userId)` with the notes.
2. Parse `new URL(window.location.href).searchParams.get("pendingPurchase")` after mount.
3. On register, build `pendingPurchaseNoteDraft`, run its body through `analyzeFinancialNote` with the note movement date/currency, call `createPendingPurchaseNote`, reload notes, select the returned note ID and focus the editor.
4. If already linked, select the existing note without creating another.
5. In `confirmDetectedItems`, find the pending purchase whose `linkedNoteId === selectedNote.id` and pass `{ pendingPurchaseId: purchase.id }`.
6. After the atomic RPC succeeds, remove only that purchase from local pending state.
7. If the RPC fails, keep both the purchase and note available and show the existing save error.

Do not resolve on draft save, parsing, editing, note selection or an unrelated confirmed expense.

- [ ] **Step 6: Integrate Configuracion lazily**

Export `ApplePaySettingsPanel` through `lazy-sections.tsx` and render it immediately after `NotificationSettingsPanel`. Preserve all existing section order and loading behavior.

- [ ] **Step 7: Verify focused UI and parser flows**

Run: `npm run test:notifications`

Expected: PASS.

Run: `npm run test:parser`

Expected: PASS.

Run: `npx tsc --noEmit`

Expected: PASS.

- [ ] **Step 8: Commit only new UI files when safe**

```bash
git add src/components/libertad-dashboard/apple-pay-settings-panel.tsx src/components/financial-notes/pending-purchases-panel.tsx
git diff --cached --check
git commit -m "feat: register pending purchases from Notes"
```

Leave all overlapping dashboard, notes and persistence files unstaged if they contain inseparable pre-existing work.

### Task 6: Operacion, changelog y verificacion final

**Files:**
- Modify: `README.md`
- Modify: `CHANGELOG.md`
- Modify: `package.json`

**Interfaces:**
- Documents the exact migration, function deployment and iPhone Shortcut contract.

- [ ] **Step 1: Document deployment**

Add these commands without real project values or secrets:

```bash
supabase functions deploy manage-apple-pay-key --no-verify-jwt
supabase functions deploy apple-pay-webhook --no-verify-jwt
supabase functions deploy send-push-reminders --no-verify-jwt
```

Document applying `20260721150000_create_pending_apple_pay_purchases.sql`, confirming `libertad-push-reminders` uses `*/5 * * * *`, preserving existing VAPID/Vault secrets, generating the key in Configuracion, and building the five-step Shortcut recipe. State that the webhook URL and generated key are copied from Libertad OS and that the key must not be shared.

- [ ] **Step 2: Update Unreleased changelog**

Append one bullet:

```text
Libertad OS recibe una sola solicitud del Atajo al pagar con Apple Pay, crea una compra pendiente privada y la recuerda cada dos horas entre las 08:00 y las 00:00 hasta confirmar su gasto en una nota vinculada.
```

- [ ] **Step 3: Run complete proportional verification**

Run in order:

```bash
npm run test:notifications
npm run test:parser
npx tsc --noEmit
npm run lint
npm run build
git diff --check
```

Expected: all commands PASS with no new warnings. Build must retain the PWA manifest and existing app route.

- [ ] **Step 4: Perform security and ownership review**

Confirm:

- no `.env.local`, service-role value, VAPID private key or generated Apple Pay secret appears in tracked diffs;
- `pending_purchases` is client-readable only for `auth.uid() = user_id`;
- credentials have no authenticated table grants;
- body `user_id`, `status` and `next_reminder_at` are ignored or rejected;
- push payload contains no amount or merchant;
- only the linked-note confirmation RPC sets `resolved`;
- every changed overlapping file has been reviewed against the pre-existing dirty baseline.

- [ ] **Step 5: Manual deployment handoff**

Report that code completion does not itself activate production. Provide this ordered handoff:

1. Apply the migration in Supabase.
2. Deploy all three Edge Functions.
3. Verify the five-minute Cron and existing Vault values.
4. Deploy the Next.js app over HTTPS.
5. Install/open the PWA on iPhone and activate Push.
6. Generate the Apple Pay key and configure the Shortcut.
7. Make a real or controlled Apple Pay transaction, confirm one pending row, wait/temporarily adjust a test schedule if needed, and verify that confirming the linked expense stops further pushes.

- [ ] **Step 6: Commit documentation only when it can be isolated**

`README.md`, `CHANGELOG.md` and `package.json` already contain local changes. Do not commit them unless the task-specific hunks can be staged without including other work. Report all remaining uncommitted files explicitly.

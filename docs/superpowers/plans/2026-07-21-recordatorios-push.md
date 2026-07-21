# Recordatorios Push Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar Web Push real en iPhone y Android para seis acciones financieras, con PWA instalable, reglas de calendario, preferencias privadas, deduplicacion y envio programado desde Supabase.

**Architecture:** Las reglas puras y los adaptadores Supabase viven en `src/lib` para que el panel cliente y la Edge Function compartan exactamente la misma evaluacion. La PWA registra un service worker y guarda una suscripcion Web Push por dispositivo; Supabase Cron invoca cada hora una Edge Function que evalua pendientes, agrupa avisos y envia con VAPID. La interfaz de Configuracion muestra estado, preferencias y pendientes aun cuando el push este desactivado.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Supabase Postgres/RLS/Cron/Edge Functions, Web Push API, service workers, VAPID, `web-push@3.6.7` dentro de Deno.

## Global Constraints

- Zona horaria fija inicial: `America/Montevideo`.
- Hora objetivo: 12:00.
- Repeticion: 48 horas mientras siga pendiente.
- Aporte mensual: dia 10.
- Metas monetarias: dia 15 de cada mes.
- Datos desactualizados: 30 dias.
- Cartera: cada 3 meses.
- Ningun recordatorio crea, confirma, modifica o elimina movimientos financieros.
- Los payloads push no incluyen montos, nombres de notas, patrimonio ni contenido sensible.
- Todas las tablas privadas usan RLS con `auth.uid() = user_id`.
- La clave VAPID privada y la service role nunca usan el prefijo `NEXT_PUBLIC_`.
- Preservar todos los cambios locales ya presentes y agregar al `CHANGELOG.md` sin reemplazar entradas existentes.

## File Map

- `src/lib/notification-reminders.ts`: tipos, calendario local y evaluacion pura de las seis reglas.
- `src/lib/notification-persistence.ts`: conversion de filas, consultas RLS, preferencias, suscripciones, resoluciones e historial.
- `src/lib/web-push-client.ts`: registro PWA, permiso, alta y baja de la suscripcion del dispositivo.
- `src/components/libertad-dashboard/notification-settings-panel.tsx`: instalacion, permiso, preferencias y lista accionable de pendientes.
- `src/lib/fixed-monthly-expenses.ts`: agrega `dueDay` al dominio de gastos fijos.
- `src/components/libertad-dashboard/fixed-monthly-expenses-panel.tsx`: edicion y visualizacion del vencimiento.
- `src/app/manifest.ts`: manifiesto PWA tipado por Next.js.
- `public/sw.js`: recepcion y apertura segura de notificaciones.
- `supabase/migrations/20260721130000_create_push_notifications.sql`: esquema, RLS, indices, restricciones y Cron.
- `supabase/functions/send-push-reminders/index.ts`: endpoint de prueba autenticado y ejecucion programada.
- `supabase/functions/send-push-reminders/deno.json`: dependencias aisladas de la Edge Function.
- `supabase/config.toml`: configura la funcion para validar internamente usuario o secreto de Cron.
- `.env.example`, `README.md`, `CHANGELOG.md`: configuracion y operacion.
- `tests/notification-reminders-regression.ts`: reglas de negocio y fechas.
- `tests/notification-persistence-regression.ts`: mapeo, consultas y migracion.
- `tests/pwa-push-regression.ts`: manifiesto, service worker, panel y Edge Function.
- `package.json`: comando enfocado `test:notifications` y ejecucion dentro de la regresion general.

---

### Task 1: Motor puro de recordatorios

**Files:**
- Create: `src/lib/notification-reminders.ts`
- Create: `tests/notification-reminders-regression.ts`
- Modify: `package.json`

**Interfaces:**
- Produces: `DEFAULT_NOTIFICATION_PREFERENCES`, `evaluateNotificationReminders(input)`, `effectiveMonthlyDueDate(year, month, dueDay)`, `notificationPeriodKey(type, dateKey)`.
- Produces types: `NotificationPreferences`, `NotificationSnapshot`, `NotificationReminder`, `NotificationResolution`.

- [ ] **Step 1: Write failing calendar and eligibility tests**

Create assertions that fix the public API and cover: Montevideo local date, day 31 in February, three-day expense preview, contribution from day 10, monetary goal from day 15, 30-day staleness, quarterly review, uncategorized real items, ignored/non-real exclusions, and resolution keys.

```ts
const reminders = evaluateNotificationReminders({
  now: new Date("2026-07-15T15:00:00.000Z"),
  preferences: DEFAULT_NOTIFICATION_PREFERENCES,
  snapshot,
});

assert(
  reminders.some((item) => item.type === "investment_contribution"),
  "the monthly contribution stays pending after day 10",
);
assert(
  reminders.some((item) => item.type === "savings_goal"),
  "a monetary goal becomes due on day 15",
);
```

- [ ] **Step 2: Add and run the focused test command**

Add `test:notifications` using the repository's existing compile-then-run pattern, including all three notification regression files once they exist. Initially execute only the first compiled file.

Run: `npm run test:notifications`

Expected: FAIL because `src/lib/notification-reminders.ts` does not exist.

- [ ] **Step 3: Implement the minimal pure engine**

Use these stable type names and reminder types:

```ts
export type NotificationReminderType =
  | "uncategorized_movement"
  | "fixed_expense_due"
  | "investment_contribution"
  | "savings_goal"
  | "stale_data"
  | "portfolio_review";

export type NotificationReminder = {
  key: string;
  type: NotificationReminderType;
  title: string;
  detail: string;
  href: string;
  entityKey: string;
  periodKey: string;
  canResolveManually: boolean;
};
```

Calculate all dates from `Intl.DateTimeFormat(..., { timeZone })`; never derive Montevideo dates with server-local getters. Treat `sin categoria` and `varios` as uncategorized. Clamp `dueDay` to the last day of the month. A fixed expense is eligible exactly three days before due date and every day from due date onward; delivery throttling is separate from eligibility.

- [ ] **Step 4: Verify RED becomes GREEN and refactor without changing behavior**

Run: `npm run test:notifications`

Expected: PASS with all domain assertions.

- [ ] **Step 5: Commit the isolated domain slice**

```bash
git add package.json tests/notification-reminders-regression.ts src/lib/notification-reminders.ts
git commit -m "feat: add push reminder rules"
```

### Task 2: Esquema privado y persistencia cliente/servidor

**Files:**
- Create: `supabase/migrations/20260721130000_create_push_notifications.sql`
- Create: `src/lib/notification-persistence.ts`
- Create: `tests/notification-persistence-regression.ts`
- Modify: `src/lib/fixed-monthly-expenses.ts`
- Modify: `src/lib/supabase-persistence.ts`
- Modify: `tests/fixed-monthly-expenses-regression.ts`
- Modify: `tests/supabase-persistence-regression.ts`

**Interfaces:**
- Consumes: notification types from Task 1.
- Produces: `loadNotificationPreferences`, `saveNotificationPreferences`, `loadNotificationSnapshot`, `savePushSubscription`, `removePushSubscription`, `resolveNotificationReminder`, `loadActivePushSubscriptions`, `loadNotificationDeliveries`, `claimNotificationDelivery`, `completeNotificationDelivery`.
- Extends: `FixedMonthlyExpense` and `FixedMonthlyExpenseDraft` with `dueDay?: number`.

- [ ] **Step 1: Write failing mapping and migration assertions**

Assert that expense rows round-trip `due_day`, invalid due days normalize to `undefined`, the migration creates the four notification tables, enables RLS, checks all six reminder types, adds `due_day`, uses unique subscription and resolution identities, and declares the hourly Cron job.

```ts
assert(
  migrationSource.includes("alter table public.fixed_monthly_expenses add column if not exists due_day"),
  "the migration stores an optional monthly due day",
);
assert(
  migrationSource.match(/alter table public\.(push_subscriptions|notification_preferences|notification_resolutions|notification_deliveries) enable row level security/g)?.length === 4,
  "every notification table enables RLS",
);
```

- [ ] **Step 2: Run focused tests and verify the expected failure**

Run: `npm run test:notifications`

Expected: FAIL because the persistence module and migration are absent.

- [ ] **Step 3: Implement the migration**

Create:

```sql
public.push_subscriptions
public.notification_preferences
public.notification_resolutions
public.notification_deliveries
```

Use `on delete cascade`, `set_updated_at()` triggers, checks for hours/days/frequencies, RLS policies per user, and indexes for active subscriptions plus recent successful deliveries. Schedule `5 * * * *` through `pg_cron` and `pg_net`; read `project_url`, `publishable_key`, and `push_cron_secret` from Vault at execution time and send the secret in `x-cron-secret`.

- [ ] **Step 4: Implement typed persistence and due-day mapping**

`loadNotificationSnapshot` must select only fields needed by the rules from `financial_notes`, `fixed_monthly_expenses`, `confirmed_transactions`, `annual_goals`, `dashboard_settings`, `target_portfolios`, `bot_opera24hs_investments`, and `notification_resolutions`. The same function accepts any Supabase-compatible client so the browser and Edge Function share it.

`savePushSubscription` upserts on `user_id,endpoint`; `removePushSubscription` scopes by both user and endpoint; resolution upserts on `user_id,reminder_type,entity_key,period_key`.

- [ ] **Step 5: Run notification and existing persistence tests**

Run: `npm run test:notifications`

Expected: PASS.

Run: `npm run test:parser`

Expected: PASS, including existing fixed-expense and Supabase regressions.

- [ ] **Step 6: Commit the schema and persistence slice**

```bash
git add supabase/migrations/20260721130000_create_push_notifications.sql src/lib/notification-persistence.ts src/lib/fixed-monthly-expenses.ts src/lib/supabase-persistence.ts tests/notification-persistence-regression.ts tests/fixed-monthly-expenses-regression.ts tests/supabase-persistence-regression.ts
git commit -m "feat: persist push notification state"
```

### Task 3: PWA y suscripcion Web Push

**Files:**
- Create: `src/app/manifest.ts`
- Create: `public/sw.js`
- Create: `src/lib/web-push-client.ts`
- Create: `tests/pwa-push-regression.ts`
- Modify: `src/app/layout.tsx`
- Modify: `.env.example`

**Interfaces:**
- Consumes: `savePushSubscription` and `removePushSubscription` from Task 2.
- Produces: `getPushCapability`, `registerPushDevice`, `unregisterPushDevice`, `getCurrentPushSubscription`.

- [ ] **Step 1: Write failing PWA/service-worker assertions**

Assert the manifest has `id: "/"`, `display: "standalone"`, `start_url: "/"`, 512px and 180px icons, and the expected theme colors. Assert the worker handles `push` and `notificationclick`, uses `/icon.png`, validates same-origin relative routes, and never interpolates financial values.

- [ ] **Step 2: Verify the PWA test fails**

Run: `npm run test:notifications`

Expected: FAIL because the manifest and worker do not exist.

- [ ] **Step 3: Implement the Next.js manifest and metadata**

Use the documented `MetadataRoute.Manifest` API and extend root metadata with `applicationName`, `appleWebApp`, `themeColor` through the supported viewport export when required by Next.js 16.

```ts
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Libertad OS",
    short_name: "Libertad",
    start_url: "/",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#14532d",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
```

- [ ] **Step 4: Implement safe worker and browser adapter**

Request permission only inside `registerPushDevice`. Convert the public VAPID base64url key to `Uint8Array`, register `/sw.js`, subscribe with `userVisibleOnly: true`, and persist `endpoint`, `p256dh`, `auth`, user agent and a stable device label. On removal, delete the server row before or after `subscription.unsubscribe()` while reporting partial failures clearly.

- [ ] **Step 5: Verify PWA tests and production compilation**

Run: `npm run test:notifications`

Expected: PASS.

Run: `npx tsc --noEmit`

Expected: PASS.

- [ ] **Step 6: Commit the installable client slice**

```bash
git add .env.example src/app/layout.tsx src/app/manifest.ts src/lib/web-push-client.ts public/sw.js tests/pwa-push-regression.ts
git commit -m "feat: make Libertad OS push installable"
```

### Task 4: Configuracion, vencimientos y pendientes internos

**Files:**
- Create: `src/components/libertad-dashboard/notification-settings-panel.tsx`
- Modify: `src/components/libertad-dashboard/fixed-monthly-expenses-panel.tsx`
- Modify: `src/components/libertad-dashboard/lazy-sections.tsx`
- Modify: `src/components/libertad-dashboard.tsx`
- Modify: `tests/pwa-push-regression.ts`
- Modify: `tests/navigation-modules-regression.ts`

**Interfaces:**
- Consumes: all client and domain APIs from Tasks 1-3.
- `NotificationSettingsPanel` props: `{ supabase: SupabaseClient; userId: string }`.
- Extends the fixed-expense editor with `dueDay?: number` and copy `Dia de vencimiento`.

- [ ] **Step 1: Add failing UI source regressions**

Assert the settings panel contains: `Activar notificaciones`, iPhone installation guidance, `Enviar notificacion de prueba`, six category toggles, fixed schedule summary, permission state, device disable action, pending reminder list, resolution action, and links to `#notas`, `#vida`, `#cartera`, and `#configuracion`. Assert Configuracion renders the panel and fixed expenses expose the due-day input.

- [ ] **Step 2: Run the focused suite and confirm RED**

Run: `npm run test:notifications`

Expected: FAIL on missing settings panel and due-day UI.

- [ ] **Step 3: Implement the notification settings panel**

Load preferences and snapshot on mount, render capability states without auto-requesting permission, and save each toggle optimistically with rollback on error. `Enviar notificacion de prueba` invokes `send-push-reminders` with `{ mode: "test" }` through the authenticated Supabase client. Manual resolution is shown only when `canResolveManually` is true and refreshes the pending list after persistence succeeds.

Keep the six labels exactly:

```text
Movimientos sin categorizar
Vencimientos de gastos fijos
Aporte mensual de inversion
Metas de ahorro
Datos desactualizados
Revision trimestral de cartera
```

- [ ] **Step 4: Add due-day editing and dashboard integration**

Render an optional numeric input with `min="1"`, `max="31"`, and blank meaning no reminders. Pass `dueDay` through `startEditingFixedExpense`, update calls and row copy. Dynamically export `NotificationSettingsPanel` and render it in Configuracion before the fixed-expense panel so notification deep links land near the controls.

- [ ] **Step 5: Verify focused, navigation and TypeScript tests**

Run: `npm run test:notifications`

Expected: PASS.

Run: `npm run test:parser`

Expected: PASS.

Run: `npx tsc --noEmit`

Expected: PASS.

- [ ] **Step 6: Commit the user-facing controls**

```bash
git add src/components/libertad-dashboard/notification-settings-panel.tsx src/components/libertad-dashboard/fixed-monthly-expenses-panel.tsx src/components/libertad-dashboard/lazy-sections.tsx src/components/libertad-dashboard.tsx tests/pwa-push-regression.ts tests/navigation-modules-regression.ts
git commit -m "feat: add push notification controls"
```

### Task 5: Edge Function, VAPID y entrega idempotente

**Files:**
- Create: `supabase/functions/send-push-reminders/index.ts`
- Create: `supabase/functions/send-push-reminders/deno.json`
- Create: `supabase/config.toml`
- Modify: `tsconfig.json`
- Modify: `eslint.config.mjs`
- Modify: `tests/pwa-push-regression.ts`

**Interfaces:**
- Consumes: `evaluateNotificationReminders`, persistence snapshot/subscription/delivery APIs.
- Environment: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `PUSH_CRON_SECRET`.
- HTTP: `{ mode: "test" }` for an authenticated user; `{ mode: "scheduled" }` with `x-cron-secret` for Cron.

- [ ] **Step 1: Add failing Edge Function security and delivery assertions**

Assert exact secret names, manual authorization branches, CORS handling, `webpush.setVapidDetails`, `webpush.sendNotification`, 404/410 subscription deactivation, delivery claim/completion, privacy-safe payload copy, and no service-role/public-key mix-up.

- [ ] **Step 2: Run and verify expected RED**

Run: `npm run test:notifications`

Expected: FAIL because the Edge Function is absent.

- [ ] **Step 3: Implement isolated Deno dependencies and root exclusions**

Use function-local imports pinned to exact versions:

```json
{
  "imports": {
    "@supabase/supabase-js": "npm:@supabase/supabase-js@2.108.2",
    "web-push": "npm:web-push@3.6.7"
  }
}
```

Exclude only `supabase/functions/**` from root TypeScript and ESLint because Deno performs its own type/lint pass; do not exclude migrations or notification tests.

- [ ] **Step 4: Implement authenticated test delivery**

For browser test calls, read the bearer token, validate it with Supabase Auth, load only that user's active subscriptions, and send:

```json
{
  "title": "Libertad OS",
  "body": "Las notificaciones estan activas.",
  "url": "/#configuracion",
  "tag": "libertad-push-test"
}
```

- [ ] **Step 5: Implement scheduled grouped delivery**

Validate `x-cron-secret` with constant-time comparison, select enabled preferences, restrict evaluation to local hour 12, evaluate each snapshot, filter each subscription by successful deliveries in the previous 48 hours, claim rows before sending, and update each claim to `sent` or `failed`. Mark endpoints inactive on 404/410. Use grouped privacy-safe copy: `Tenes N acciones financieras pendientes` and `Abri Libertad OS para revisarlas.`

- [ ] **Step 6: Verify Edge source, focused tests and root build inputs**

Run: `npm run test:notifications`

Expected: PASS.

Run: `npx tsc --noEmit`

Expected: PASS with Deno files intentionally isolated.

- [ ] **Step 7: Commit the sender**

```bash
git add supabase/config.toml supabase/functions/send-push-reminders/index.ts supabase/functions/send-push-reminders/deno.json tsconfig.json eslint.config.mjs tests/pwa-push-regression.ts
git commit -m "feat: send scheduled web push reminders"
```

### Task 6: Operacion, changelog y verificacion completa

**Files:**
- Modify: `README.md`
- Modify: `CHANGELOG.md`
- Modify: `package.json`

**Interfaces:**
- Documents the exact Supabase/Vercel deployment contract and device validation steps.

- [ ] **Step 1: Add deployment documentation**

Document these exact values and commands without real secrets:

```text
NEXT_PUBLIC_VAPID_PUBLIC_KEY
VAPID_PUBLIC_KEY
VAPID_PRIVATE_KEY
VAPID_SUBJECT=mailto:owner@example.com
PUSH_CRON_SECRET
vault secret: project_url
vault secret: publishable_key
vault secret: push_cron_secret
```

Include migration execution, `supabase functions deploy send-push-reminders --no-verify-jwt`, Vault setup, Cron monitoring, HTTPS requirement, iPhone Home Screen installation and Android PWA installation.

- [ ] **Step 2: Add the Unreleased changelog entry**

Append one concise bullet describing real iPhone/Android push reminders for uncategorized movements, due expenses, monthly contribution, savings goals, stale data and quarterly portfolio review.

- [ ] **Step 3: Run the complete proportional verification**

Run: `npm run test:notifications`

Expected: PASS.

Run: `npm run test:parser`

Expected: PASS.

Run: `npm run lint`

Expected: PASS without warnings introduced by notification files.

Run: `npm run build`

Expected: PASS and generate `/manifest.webmanifest` plus the existing application routes.

- [ ] **Step 4: Review security and workspace boundaries**

Run: `git diff --check`

Expected: no whitespace errors.

Run: `git status --short`

Expected: notification files are identifiable; pre-existing unrelated modifications and logs remain un-staged and untouched.

Search tracked changes for `service_role`, VAPID private material, real Supabase URLs and `.env.local`; only variable names and documentation placeholders may appear.

- [ ] **Step 5: Commit only notification work if overlapping dirty files can be staged safely**

```bash
git add README.md CHANGELOG.md package.json
git commit -m "docs: explain push reminder deployment"
```

If an overlapping file contains inseparable pre-existing edits, leave implementation uncommitted and report the exact file instead of including unrelated work.

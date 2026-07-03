# Libertad OS Native Notion Finance System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate the authenticated user's current Libertad OS data from Supabase into Notion once, then make Notion the immediate, native source of truth for daily financial operation.

**Architecture:** A one-time authenticated migration surface reuses the existing Supabase session and server-only Notion token to preview, deduplicate, and copy data safely. After reconciliation, native Notion formulas, relations, rollups, filtered capture views, and canonical configuration rows calculate all ongoing metrics without a scheduler or permanent sync service.

**Tech Stack:** Next.js App Router, TypeScript, existing Supabase client/RLS, Notion REST API `2025-09-03`, native Notion databases/formulas/rollups/views, existing Node regression runner.

---

## File map

- Create `src/lib/notion-migration.ts`: pure normalization, deduplication keys, and Supabase-to-Notion property mappings.
- Create `src/app/api/notion-migration/route.ts`: authenticated dry-run and commit endpoint; no service-role access.
- Create `src/app/migrar-notion/page.tsx`: one-time local migration UI using the existing Supabase session.
- Create `tests/notion-migration-regression.ts`: mapping, deduplication, currency, and confirmation regressions.
- Modify `package.json`: include the focused regression in `test:parser`.
- Modify `CHANGELOG.md`: record migration and Notion-only operation.
- Modify Notion data sources `Movimientos`, `Configuración`, `Meses`, `Roadmap`, and the Libertad OS home page.

### Task 1: Lock the migration contract with tests

**Files:**
- Create: `tests/notion-migration-regression.ts`
- Create: `src/lib/notion-migration.ts`
- Modify: `package.json`

- [ ] **Step 1: Add the regression entry to `test:parser`**

Insert this command before the final `.tmp/parser-tests` cleanup:

```json
"node .tmp/parser-tests/tests/notion-migration-regression.js"
```

- [ ] **Step 2: Write failing mapping tests**

The test imports:

```ts
import {
  movementDedupKey,
  transactionToNotionProperties,
  type NotionMovementInput,
} from "../src/lib/notion-migration";
```

Cover these exact expectations:

```ts
const usd = transactionToNotionProperties({
  id: "tx-1",
  type: "gasto",
  amount: 120,
  currency: "USD",
  category: "comida",
  date: "2026-07-03",
  recurring: false,
  impulse: false,
  sourceText: "Supermercado",
});

assert.equal(usd.Estado, "Confirmado");
assert.equal(usd["Intención"], "Real");
assert.equal(usd.Ignorado, "__NO__");
assert.equal(usd["Importe original"], 120);
assert.equal(usd.Moneda, "USD");
assert.equal(usd["Clave migración"], "transaction:tx-1");
```

Also prove that equal type/date/amount/currency/text values create the same fallback dedup key, a changed amount changes it, and UYU preserves the original rate.

- [ ] **Step 3: Run RED**

Run: `npm run test:parser`

Expected: TypeScript fails because the migration exports do not exist.

- [ ] **Step 4: Implement pure mappings**

Define:

```ts
export type NotionMovementInput = {
  id?: string;
  type: "gasto" | "ingreso" | "inversion" | "ahorro" | "deuda" | "decision";
  amount: number;
  currency: string;
  category: string;
  date: string;
  recurring: boolean;
  impulse: boolean;
  sourceText: string;
  rate?: number;
};

export function movementDedupKey(input: NotionMovementInput): string;
export function transactionToNotionProperties(input: NotionMovementInput): Record<string, string | number>;
```

The mapping must emit `Estado = Confirmado`, `Intención = Real`, `Ignorado = __NO__`, preserve original financial fields, and use `transaction:<id>` when an ID exists.

- [ ] **Step 5: Run GREEN and commit**

Run: `npm run test:parser`

Expected: every regression suite passes.

Commit only the three Task 1 files with `test: define safe Notion migration mapping`.

### Task 2: Add an authenticated dry-run migration endpoint

**Files:**
- Create: `src/app/api/notion-migration/route.ts`
- Modify: `src/lib/notion-migration.ts`
- Test: `tests/notion-migration-regression.ts`

- [ ] **Step 1: Read the bundled Next.js Route Handler and environment-variable guides**

Run:

```powershell
rg -n "Route Handlers|environment variables" node_modules/next/dist/docs
```

Open the matching App Router guides before implementing the endpoint.

- [ ] **Step 2: Add failing reconciliation tests**

Test `reconcileMovementSets(source, target)` with one unchanged row, one missing row, and one key collision. Expected output:

```ts
{
  create: ["transaction:tx-2"],
  unchanged: ["transaction:tx-1"],
  conflicts: ["fallback:gasto|2026-07-03|120|USD|supermercado"]
}
```

- [ ] **Step 3: Implement reconciliation and run GREEN**

The function must never classify a collision as safe to overwrite. Run `npm run test:parser`; expect PASS.

- [ ] **Step 4: Implement `POST /api/notion-migration`**

The request body is exactly:

```ts
type MigrationRequest = { mode: "preview" | "commit" };
```

The handler must:

1. require `Authorization: Bearer <Supabase access token>`;
2. create a Supabase client with the public URL/anon key and that bearer token;
3. resolve the user with `auth.getUser(token)` and never accept `user_id` from input;
4. load dashboard data, confirmed transactions, and fixed expenses through existing persistence functions;
5. query Notion with server-only `NOTION_API_KEY` and API version `2025-09-03`;
6. return counts and conflicts in preview mode without writes;
7. create only missing records in commit mode;
8. never delete or overwrite a Notion row;
9. omit secrets, access tokens, and raw credentials from responses and logs.

Use the current data-source IDs:

```ts
const NOTION_DATA_SOURCES = {
  movements: "1726e177-dfd3-4317-a1ea-860462a4213e",
  configuration: "4648b177-00c5-4b83-bb09-5c41a2a06013",
  fixedExpenses: "f132ef87-438d-4bcc-8281-42ab9913a95d",
  assets: "e91c7428-ea7c-4c0d-b96d-f05df5b3f45e",
  debts: "f505b265-b355-468d-8da7-abb7c00ca878",
  investments: "485fd05e-79e4-4bea-a496-22061f85c7a1",
} as const;
```

- [ ] **Step 5: Verify endpoint types**

Run: `npx tsc --noEmit`

Expected: no TypeScript errors.

Commit Task 2 files with `feat: add authenticated Notion migration preview`.

### Task 3: Add and run the one-time migration UI

**Files:**
- Create: `src/app/migrar-notion/page.tsx`
- Modify: `CHANGELOG.md`

- [ ] **Step 1: Implement the migration page**

The client page must obtain the current session from `getSupabaseClient()`, show a sign-in requirement when absent, and provide two actions:

```text
Vista previa — read-only reconciliation
Migrar faltantes — create only records classified as missing
```

The commit button stays disabled until preview succeeds with zero unresolved schema errors. Display created, unchanged, conflict, and failed counts.

- [ ] **Step 2: Add a changelog entry**

Record the conservative Supabase-to-Notion migration, direct confirmation of manually created movements, and Notion becoming the operational source.

- [ ] **Step 3: Run focused verification**

Run: `npm run test:parser`

Run: `npx tsc --noEmit`

Expected: both pass.

- [ ] **Step 4: Open the page locally and authenticate**

Run `npm run dev`, open `http://127.0.0.1:3000/migrar-notion`, and have the user sign in through the app UI. Do not request or handle their password in chat or terminal output.

- [ ] **Step 5: Execute preview, review conflicts, then commit**

Do not commit while preview reports schema errors. After commit, run preview again; expected `create = 0`, proving idempotency.

Commit Task 3 files with `feat: add one-time Notion migration control`.

### Task 4: Convert Movimientos to direct-confirmation operation

**External state:**
- Modify Notion data source `Movimientos` (`1726e177-dfd3-4317-a1ea-860462a4213e`).
- Modify Notion data source `Meses` (`8f810889-5b85-4ccf-9ed2-f89a33d94beb`).

- [ ] **Step 1: Export a JSON backup before schema changes**

Use the private Notion integration to paginate every row and save a timestamped backup under `.tmp/notion-backups/`. Verify counts and page IDs before continuing. Do not commit the backup.

- [ ] **Step 2: Add migration and period properties**

Add only if absent:

```sql
ADD COLUMN "Clave migración" RICH_TEXT;
ADD COLUMN "Origen" SELECT('Manual':green, 'Supabase':blue, 'Notion histórico':gray);
ADD COLUMN "Período" RELATION('8f810889-5b85-4ccf-9ed2-f89a33d94beb', DUAL 'Movimientos' 'period-movements');
ADD COLUMN "Datos completos" FORMULA('not empty(prop("Fecha")) and prop("Importe original") > 0 and not empty(prop("Moneda")) and (prop("Moneda") == "USD" or prop("Cotización") > 0)');
```

- [ ] **Step 3: Preserve safety while making manual rows direct**

Update the impact formulas so a row is real when:

```text
not Ignorado
AND Tipo != Decisión
AND Datos completos
AND (Origen = Manual OR (Estado = Confirmado AND Intención = Real))
```

This keeps migrated historical previews from becoming real while allowing every complete manual row to count immediately.

- [ ] **Step 4: Backfill provenance and relations**

Mark migrated rows `Origen = Supabase`, existing unmatched rows `Origen = Notion histórico`, and new capture-template rows `Origen = Manual`. Relate every movement to `Mi sistema` and to the month matching `Fecha`.

- [ ] **Step 5: Verify formulas with three controlled rows**

Create test rows for USD expense, UYU income with a rate, and an incomplete UYU expense. Confirm the first two affect totals and the incomplete row does not. Remove only those explicitly tagged test rows after recording results.

### Task 5: Make native capture populate required relations immediately

**External state:**
- Modify the Dashboard page and current-month linked database views.

- [ ] **Step 1: Ensure month rows exist**

Create one `Meses` row per month from the earliest migrated movement through December 2027. Set `Mes = YYYY-MM` and `Fecha inicial` to the first day of each month.

- [ ] **Step 2: Create a current-month capture view**

On Dashboard, add a linked `Movimientos` table filtered by:

```text
Período contains the current month row
Configuración contains Mi sistema
Origen is Manual
```

Show only `Movimiento`, `Fecha`, `Tipo`, `Categoría`, `Importe original`, `Moneda`, `Cotización`, `Recurrente`, and `Impulso`. Creating a row inside this filtered view must inherit the three fixed relation/default values.

- [ ] **Step 3: Create historical capture views inside month pages**

Each month page receives the same linked view filtered to itself. A backdated entry is created from that month's page, ensuring the period relation without a scheduler.

- [ ] **Step 4: Verify immediate propagation**

Create one manual test movement from the current-month view and verify the Configuración rollups and month totals change before any refresh job runs.

### Task 6: Replace manual snapshots and finish derived sections

**External state:**
- Modify Libertad OS home, Dashboard, Revisión, Margen, and Roadmap views.

- [ ] **Step 1: Replace the home snapshot block**

Remove only the static KPI text and replace it with a compact linked view of `Configuración` showing:

```text
Patrimonio actual USD
Capital invertido actual USD
Número de libertad efectivo
Progreso hacia libertad
```

Preserve every child page and existing database block.

- [ ] **Step 2: Make recurring expense impact explicit**

Add `_Impacto libertad único` to `Movimientos`; it returns `Importe USD × 25` only for complete, real, non-recurring expenses. Add separate rollups for recurring real expenses and one-off freedom impact, then calculate:

```text
Gasto mensual deseado efectivo = Gasto mensual deseado USD + gastos recurrentes posteriores a Fecha base
Número de libertad efectivo = (Gasto mensual deseado efectivo × 12 × 25) + impacto libertad de gastos únicos
Progreso hacia libertad = Patrimonio actual USD / Número de libertad efectivo
```

Do not include recurring expenses in the one-off rollup and do not add one-off expenses to desired monthly spend. This prevents both classes from being counted twice.

- [ ] **Step 3: Finish monthly and margin views**

For each month, expose rollups for income, expense, saving, investment, new debt, housing, transport, food, and impulse spending. Compute monthly margin and savings rate from those rollups; mark missing income distinctly instead of treating it as zero certainty.

- [ ] **Step 4: Connect roadmap real values**

Use `Capital invertido actual USD` for capital milestones and `Patrimonio actual USD` for net-worth milestones. Keep bot capital and property counts sourced from their dedicated bases. Manual values may remain only when the external valuation cannot be derived, with `Última conciliación` visible.

- [ ] **Step 5: Remove obsolete operational cues**

Remove `snapshot manual`, pending-confirmation prompts, and the old sync-contract direction from user-facing views. Do not delete the historical fields or contract rows until final reconciliation is complete.

### Task 7: Reconcile, verify, and hand off Notion-only operation

**Files:**
- Modify: `CHANGELOG.md`
- Review all changed repository files and Notion databases.

- [ ] **Step 1: Run financial parity checks**

Compare migrated counts and totals for confirmed transactions, fixed expenses, assets, debts, investments, patrimonio, capital invested, monthly margin, and freedom progress. Record every intentional difference.

- [ ] **Step 2: Run repository checks**

Run: `npm run test:parser`

Run: `npm run lint`

Run: `npx tsc --noEmit`

Expected: all pass.

- [ ] **Step 3: Review scope and secrets**

Run `git diff --check`, `git status --short`, and a targeted diff of migration files, tests, package metadata, and changelog. Confirm no `.env*`, tokens, backups, unrelated files, or service-role credentials are staged.

- [ ] **Step 4: Perform final Notion acceptance test**

Create a real-shaped but clearly tagged test movement, verify immediate Dashboard/Revisión/Margen/Roadmap propagation, then delete only that test row and verify totals revert.

- [ ] **Step 5: Final handoff**

Report migrated and deduplicated counts, remaining manual assumptions, Notion pages changed, repository commit hashes, push status, and whether any Supabase data was modified. Supabase remains untouched after the read-only migration.

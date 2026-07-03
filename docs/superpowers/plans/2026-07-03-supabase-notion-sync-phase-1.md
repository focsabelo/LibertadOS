# Supabase–Notion Sync Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect the production Supabase project read-only through MCP and add an idempotent Edge Function that imports raw Notion notes as unconfirmed drafts and projects Supabase notes plus confirmed transactions into Notion.

**Architecture:** Supabase remains authoritative for interpretation and confirmation. A server-only Edge Function uses the authenticated user context for private rows, the Notion API token from Supabase secrets, and mapping rows protected by RLS. Pure mapping and hashing logic lives in a dependency-free shared TypeScript module tested by the existing regression runner.

**Tech Stack:** Supabase Postgres/RLS, Supabase Edge Functions (Deno), Notion REST API 2026-03-11, TypeScript, existing Node regression tests.

---

### Task 1: Configure project-scoped read-only Supabase MCP

**Files:**
- Create: `.codex/config.toml`

- [ ] **Step 1: Add the scoped MCP configuration**

```toml
[mcp_servers.supabase]
url = "https://mcp.supabase.com/mcp?project_ref=xkdisdcffbubikmzekdl&read_only=true&features=database,docs"
```

- [ ] **Step 2: Verify the configuration contains no credentials**

Run: `rg -n "token|key|secret|service_role" .codex/config.toml`
Expected: no matches.

- [ ] **Step 3: Authenticate the MCP server**

Run: `codex mcp login supabase`
Expected: browser OAuth succeeds and Codex reports the server as authenticated.

- [ ] **Step 4: Verify the MCP registration**

Run: `codex mcp list`
Expected: `supabase` points to the scoped URL and is enabled.

### Task 2: Add private synchronization metadata

**Files:**
- Create: `supabase/migrations/20260703150000_create_notion_sync_metadata.sql`

- [ ] **Step 1: Write the migration**

Create two tables:

```sql
create table public.notion_sync_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  entity_type text not null check (entity_type in ('financial_note', 'confirmed_transaction')),
  source_id uuid not null,
  notion_page_id text not null,
  content_hash text not null,
  source_updated_at timestamptz,
  synced_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, entity_type, source_id),
  unique (user_id, notion_page_id)
);

create table public.notion_note_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  notion_page_id text not null,
  financial_note_id uuid references public.financial_notes(id) on delete set null,
  content_hash text not null,
  status text not null default 'imported' check (status in ('imported', 'unchanged', 'conflict', 'failed')),
  last_error text,
  imported_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, notion_page_id)
);
```

Add `set_updated_at` triggers, enable RLS, and add select/insert/update/delete policies using `auth.uid() = user_id` for both tables.

- [ ] **Step 2: Verify security invariants statically**

Run: `rg -n "enable row level security|auth\.uid\(\) = user_id" supabase/migrations/20260703150000_create_notion_sync_metadata.sql`
Expected: both tables enable RLS and every policy is user-scoped.

### Task 3: Define mapping behavior with failing tests

**Files:**
- Create: `tests/notion-sync-regression.ts`
- Create: `supabase/functions/_shared/notion-sync.ts`
- Modify: `package.json`

- [ ] **Step 1: Add the regression test to `test:parser`**

Append `node .tmp/parser-tests/tests/notion-sync-regression.js` before cleanup.

- [ ] **Step 2: Write failing tests**

Test these exported functions:

```ts
import {
  contentHash,
  financialNoteToNotionProperties,
  notionNoteToFinancialNoteDraft,
  transactionToNotionProperties,
} from "../supabase/functions/_shared/notion-sync";
```

Assertions must prove:

- confirmed transactions always map to `Estado = Confirmado` and `Intención = Real`;
- original amount, currency, conversion rate, original text, date, recurring, impulse, ignored, type, and category are preserved;
- a Notion note maps to a draft with an empty confirmed transaction list;
- editing a previously confirmed note sets `pendingReconfirmation = true` without creating a transaction;
- hashes are stable for reordered object keys and change when financial content changes.

- [ ] **Step 3: Run the focused suite and verify RED**

Run: `npm run test:parser`
Expected: TypeScript fails because `_shared/notion-sync.ts` does not yet export the required functions.

### Task 4: Implement pure mapping and hashing

**Files:**
- Create: `supabase/functions/_shared/notion-sync.ts`

- [ ] **Step 1: Implement deterministic serialization and SHA-256 hashing**

Export `stableSerialize(value)` with recursively sorted object keys and `contentHash(value)` using `crypto.subtle.digest("SHA-256", ...)`.

- [ ] **Step 2: Implement Supabase-to-Notion mappings**

`financialNoteToNotionProperties` returns Notion page property payloads for `Nota`, `Texto original`, `Estado`, `Carpeta`, `Moneda predeterminada`, `Fecha`, and `Requiere reconfirmación`.

`transactionToNotionProperties` returns property payloads for `Movimiento`, `Estado`, `Tipo`, `Intención`, `Importe original`, `Moneda`, `Cotización`, `Fecha`, `Categoría`, `Recurrente`, `Impulso`, `Ignorado`, `Texto original`, and `Fecha de confirmación`.

Spanish option mapping is explicit:

```ts
const TYPE_LABELS = {
  gasto: "Gasto",
  ingreso: "Ingreso",
  inversion: "Inversión",
  ahorro: "Ahorro",
  deuda: "Deuda",
  decision: "Decisión",
} as const;
```

- [ ] **Step 3: Implement Notion-to-Supabase draft mapping**

`notionNoteToFinancialNoteDraft` accepts extracted Notion values and an optional existing note. It preserves the existing UUID when present, stores original text, returns `analysis: []`, never returns transactions, and sets `pendingReconfirmation` when confirmed transaction IDs already exist.

- [ ] **Step 4: Run the focused suite and verify GREEN**

Run: `npm run test:parser`
Expected: all regression suites pass.

### Task 5: Implement the Edge Function adapters and operations

**Files:**
- Create: `supabase/functions/notion-sync/index.ts`
- Create: `supabase/functions/notion-sync/deno.json`
- Modify: `tsconfig.json`

- [ ] **Step 1: Exclude the Deno entry point from the Next.js compiler**

Add `"supabase/functions/**/index.ts"` to `tsconfig.json` `exclude`, while leaving `_shared/notion-sync.ts` type-checked by the regression suite.

- [ ] **Step 2: Implement request authentication and configuration validation**

Require a Supabase bearer token, resolve the user with `auth.getUser()`, and fail closed when any of these server-only values are missing:

```text
NOTION_API_TOKEN
NOTION_NOTES_DATA_SOURCE_ID
NOTION_MOVEMENTS_DATA_SOURCE_ID
```

Do not accept `user_id` from the request body.

- [ ] **Step 3: Implement `push`**

Load the authenticated user's `financial_notes` and `confirmed_transactions`. Upsert Notion pages using `notion_sync_items`; create missing pages, update changed hashes, skip unchanged hashes, and record per-entity failures. Push notes before transactions so `Nota origen` can reference the projected note page.

- [ ] **Step 4: Implement `pull-notes`**

Query the Notion Notes data source. Extract `Nota`, `Texto original`, `Carpeta`, `Moneda predeterminada`, `Fecha`, and `Requiere reconfirmación`. Skip unchanged hashes. Upsert only `financial_notes`; never write `confirmed_transactions` or alter `confirmed_transaction_ids`.

- [ ] **Step 5: Implement `reconcile` and dry-run**

Return counts for `created`, `updated`, `unchanged`, `conflicted`, and `failed`. With `dry_run: true`, perform reads and comparisons without Notion or Supabase writes.

- [ ] **Step 6: Verify TypeScript and tests**

Run: `npm run test:parser`
Expected: all tests pass.

Run: `npx tsc --noEmit`
Expected: no TypeScript errors.

### Task 6: Document deployment and operational safeguards

**Files:**
- Create: `docs/SUPABASE_NOTION_SYNC.md`
- Modify: `.env.example`
- Modify: `CHANGELOG.md`

- [ ] **Step 1: Document required secrets without values**

Document Supabase secret commands for `NOTION_API_TOKEN`, `NOTION_NOTES_DATA_SOURCE_ID`, and `NOTION_MOVEMENTS_DATA_SOURCE_ID`, the dry-run request, the first one-record push, reconciliation, rollback, and the rule that the app remains authoritative.

- [ ] **Step 2: Keep browser environment examples secret-free**

Do not add the Notion token to `.env.example`. Add only a comment pointing server-side sync configuration to `docs/SUPABASE_NOTION_SYNC.md`.

- [ ] **Step 3: Add a changelog entry**

Record the private sync metadata, read-only MCP setup, draft-only Notion import, confirmed-only transaction projection, and required Supabase migration/deployment.

### Task 7: Verify and prepare live rollout

**Files:**
- Review all touched files

- [ ] **Step 1: Run proportional verification**

Run: `npm run test:parser`
Expected: all regression suites pass.

Run: `npm run lint`
Expected: zero errors.

- [ ] **Step 2: Review security and scope**

Run: `git diff --check`

Run: `git diff -- .codex/config.toml supabase/migrations/20260703150000_create_notion_sync_metadata.sql supabase/functions tests/notion-sync-regression.ts docs/SUPABASE_NOTION_SYNC.md .env.example CHANGELOG.md package.json tsconfig.json`

Expected: no secrets, no service-role key, no automatic confirmation, no mirrored deletes, and no unrelated files.

- [ ] **Step 3: Authenticate Supabase MCP and inventory production read-only**

After OAuth, list tables and count the authenticated user's notes and confirmed transactions without updating data.

- [ ] **Step 4: Stop before live writes if secrets or deployment authorization are unavailable**

Report the exact migration, secrets, and deploy commands remaining. Do not simulate a successful deployment.

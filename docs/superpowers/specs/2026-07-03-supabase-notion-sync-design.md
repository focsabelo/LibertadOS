# Supabase–Notion Sync Design

## Decision

Supabase remains the financial source of truth. Notion is a projection for writing, review, and reporting; it never confirms financial records by directly overwriting Supabase data.

## Scope

The work is split into two independently deployable phases:

1. Connect Supabase MCP in project-scoped, read-only mode to inspect and migrate existing private data safely.
2. Add a permanent synchronization service using Supabase Edge Functions and the Notion API.

The app remains unchanged and operational during migration.

## Data ownership

Each data class has one write owner, preventing sync loops:

| Data | Write owner | Direction |
| --- | --- | --- |
| Raw notes created in Notion | Notion | Notion → Supabase import queue |
| Note interpretation and confirmation | Libertad OS app | Supabase only |
| Confirmed transactions | Supabase | Supabase → Notion |
| Settings, assets, portfolio, businesses, fixed expenses | Supabase | Supabase → Notion |
| Dashboard formulas and views | Notion projection | Derived from synchronized records |

Notion edits to projected financial rows are not imported. A confirmed Supabase transaction always wins on the next synchronization.

## Components

### Read-only Supabase MCP

The project MCP URL is scoped with `project_ref` and `read_only=true`, with only database and documentation features enabled. It is an internal migration and diagnostic tool, not a runtime dependency.

### Sync metadata

Add two private, RLS-protected tables:

- `notion_sync_items`: maps a Supabase entity to its Notion page, content hash, last synchronized version, and last error.
- `notion_note_imports`: records Notion note pages imported into Supabase, their content hash, processing status, and resulting `financial_notes.id`.

Every row belongs to `user_id`. Unique constraints make retries idempotent.

### Edge Function

Create one `notion-sync` Edge Function with explicit operations:

- `push`: upserts confirmed Supabase data into the existing Notion databases.
- `pull-notes`: reads new or changed pages from the Notion `Notas` database and creates or updates unconfirmed Supabase notes.
- `reconcile`: compares hashes and reports drift without deleting either side.

The function stores the Notion token in Supabase project secrets. No Notion or Supabase service credentials are committed or exposed to browser code.

### Triggering

Initial migration runs manually. Ongoing synchronization uses a scheduled invocation; database webhooks may enqueue a later push optimization, but are not required for the first release.

## Financial safeguards

- Detected note analysis never creates `confirmed_transactions`.
- Only rows already present in `confirmed_transactions` are projected as `Estado = Confirmado` and `Intención = Real`.
- Imported Notion notes remain drafts until confirmed in Libertad OS.
- Original note text and stored analysis are preserved.
- Deletes are never mirrored automatically. Missing records are reported during reconciliation.
- Stable source IDs and hashes prevent duplicates and repeated writes.

## Failure handling

- Each failed entity records an error without blocking unrelated entities.
- Retrying the same operation is safe.
- Notion rate limits use bounded exponential backoff.
- Reconciliation emits counts for created, updated, unchanged, conflicted, and failed entities.
- A dry-run mode produces the reconciliation report without external writes.

## Testing

- Unit tests cover mapping, currency fields, intent/state rules, hashes, and idempotency.
- Integration tests use fake Supabase and Notion adapters; they do not require real secrets.
- A read-only production audit runs before the first write.
- The first live push uses one confirmed transaction, followed by verification in both systems.

## Rollout

1. Connect read-only Supabase MCP and inventory production data.
2. Apply metadata migration and deploy the Edge Function with dry-run enabled.
3. Back up Supabase.
4. Reconcile and migrate one entity type at a time.
5. Verify totals and relationships against Libertad OS.
6. Keep the app as the operational source of truth for at least one month.

## Non-goals

- Fully bidirectional field synchronization.
- Confirming financial movements from Notion.
- Mirroring deletes automatically.
- Replacing Supabase or the existing Next.js app.

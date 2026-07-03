# Libertad OS Notion-Only Design

## Decision

Notion is the temporary source of truth for Libertad OS. The existing Next.js and Supabase application remains untouched and is not synchronized during this stage. The Notion workspace must operate independently while preserving a clean future migration path to Supabase.

## Goals

- Run the personal finance system directly in Notion without an external backend.
- Preserve the distinction between captured notes, detected previews, confirmed records, assumptions, and simulations.
- Require explicit human confirmation before detected financial data affects real metrics.
- Reproduce the useful concepts and workflows of Libertad OS with native Notion databases, relations, formulas, rollups, buttons, views, and Notion AI assistance.
- Keep stable identifiers and complete source data so records can be migrated to Supabase later.

## Non-goals

- Synchronizing Notion with the existing application.
- Recreating the exact custom interface or parser behavior of the Next.js app.
- Automatically confirming financial movements.
- Automatically mirroring deletions.
- Providing multi-user row-level security equivalent to Supabase RLS.

## Source-of-truth rules

Notion owns all records during this stage. Each financial object has one canonical database row.

- A note is a capture object, not a transaction.
- A detected movement is a review object, not real financial data.
- A movement becomes real only when `Estado = Confirmado`, `Intención = Real`, and `Ignorado = false`.
- Notion AI may suggest fields but may not set confirmation state.
- Dashboard metrics use filtered relations, formulas, and rollups over confirmed records only.
- Simulations and decisions never update confirmed totals.
- Original note text and the processed detection snapshot are always preserved.

## Core data model

### Notas

Stores title, current text, original text, folder, currency, analysis status, parser version, detected-data JSON, reconfirmation state, and related detected movements.

### Movimientos

Stores detected and confirmed financial items. It preserves type, amount, currency, conversion rate, date, category, intent, confidence, recurrence, impulse, ignored state, original text, processed JSON, debt certainty, anti-error signals, checklist, and confirmation date.

The canonical real-data filter is:

```text
Estado = Confirmado
AND Intención = Real
AND Ignorado = false
```

### Configuración

Stores editable assumptions such as desired monthly spend, confirmed monthly income, monthly contribution, expected return, exchange rate, and base snapshot dates. Assumptions remain visibly separate from confirmed movements.

### Activos, Inversiones, Deudas, Gastos fijos y Negocios

These databases hold the current balance-sheet and operating objects. Relations and stable identifiers prevent double counting. Investment current value distinguishes snapshot value from confirmed movement impact.

### Política personal

Stores the complete editable investment policy, including automation, index-first rules, 70/20/10, weekly review, market-movement rules, Bitcoin, gold, individual stocks, real estate, and change friction.

### Bot Opera24hs y Resultados del bot

The bot is a dedicated investment object. Monthly contributions, monthly results, pending capital, reinvestments, and operational capital remain separate. Only confirmed monthly result rows feed real progress.

### Meses y Revisiones

`Meses` aggregates confirmed activity and stores the monthly review, margin analysis, and lifestyle-inflation comparison. `Revisiones` stores weekly execution state and completed checklist items.

### Roadmap

Stores the seven current milestones. Real values are derived from confirmed capital, assets, and property counts when native relations permit it. Manual values must be visibly labeled and carry a reconciliation date.

## Workflows

### Capture and confirmation

1. The user creates or edits a note.
2. Notion AI suggests one or more detected movement rows.
3. Each detected row starts unconfirmed.
4. The user reviews amount, currency, date, intent, confidence, recurrence, debt details, and anti-error signals.
5. The user confirms or ignores each eligible row explicitly.
6. Only confirmed real rows appear in real-data views and rollups.
7. Editing a previously processed note marks it for reconfirmation instead of silently changing confirmed data.

### Monthly operation

1. Confirm or ignore pending detections.
2. Reconcile fixed expenses, debts, assets, investments, and bot results.
3. Review monthly income, expenses, savings, investment, debt, margin, and emotional-purchase signals.
4. Record one primary action and next-month focus.
5. Reconcile roadmap values and mark the date.

## Financial calculations

- Annual spend = desired monthly spend × 12.
- Freedom number = desired monthly spend × 12 × 25.
- Freedom progress uses invested or productive capital divided by the freedom number.
- Confirmed income and savings increase effective net worth.
- Confirmed expenses and debts decrease effective net worth.
- Confirmed investments increase effective invested capital and effective net worth without being counted twice.
- Recurring confirmed expenses affect desired monthly spend.
- One-off expenses affect the freedom number only through their annualized monthly impact when explicitly represented.
- Housing, transport, and food remain visible as critical categories.

Where Notion formulas cannot safely reproduce application logic, the field is labeled as manual or reconciled rather than presented as automatic.

## Dashboard design

The home page is an operational index, not an editable ledger. It contains linked views for:

- pending confirmations;
- recent confirmed activity;
- current position;
- monthly margin;
- next roadmap milestone;
- weekly review;
- reconciliation warnings.

No KPI is written as unqualified static text. A manual snapshot must say `snapshot manual` and show its reconciliation date.

## Safety and failure handling

- No database automation confirms records.
- No button deletes source notes or confirmed movements.
- Formula and relation failures produce visible missing-data states instead of zero-like certainty.
- Currency conversion stores the original amount, currency, rate, date, and USD equivalent.
- Duplicate prevention uses stable IDs and source relations.
- Historical confirmed records are preserved when notes are edited.

## Future Supabase readiness

Every migratable database will include:

- a stable `ID app` or equivalent key;
- creation and update timestamps where available;
- original source text;
- processed JSON snapshots for interpretations;
- explicit status and intent values;
- relation keys that can become foreign keys;
- a schema version or parser version where relevant.

The future migration will import Notion records into private, RLS-protected Supabase tables. Supabase will then become authoritative; Notion can later become a projection. That migration is a separate project and will not be anticipated with premature synchronization code.

## Implementation phases

### Phase 1 — Integrity and canonical views

Audit formulas, remove or label static KPI snapshots, establish canonical confirmed-data filters, and expose missing-data warnings.

### Phase 2 — Capture and review

Finish the note-to-detection workflow, confirmation buttons, ignored-state handling, reconfirmation behavior, and parser snapshot preservation.

### Phase 3 — Financial model

Connect configuration, assets, investments, debts, fixed expenses, businesses, policy, and bot history through relations and rollups while preventing double counting.

### Phase 4 — Reviews and roadmap

Complete monthly review, margin, lifestyle-inflation, weekly execution, and roadmap reconciliation views.

### Phase 5 — Migration readiness and verification

Add stable migration keys, verify all formulas and views with test records, document manual operations, and produce a final parity report.

## Acceptance criteria

- A newly detected note cannot change real metrics before explicit confirmation.
- Ignored, intended, thought-about, and negated movements never enter confirmed totals.
- Original note text and detected JSON remain available after review.
- Dashboard metrics trace back to canonical confirmed rows or clearly labeled manual snapshots.
- Bot contributions and results remain separate.
- Roadmap real progress and simulations remain visibly distinct.
- Each migratable record has a stable future Supabase key.
- No existing user data is deleted or overwritten during implementation.

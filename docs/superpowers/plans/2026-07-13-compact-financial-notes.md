# Compact Financial Notes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reduce permanent text and vertical length in Notas while keeping every financial review and confirmation safeguard available.

**Architecture:** Keep the existing note controller, parser, persistence, and confirmation flow. Add mobile view state and lightweight disclosures in the existing presentation components so summaries remain visible while editable detail and advisory analysis open on demand.

**Tech Stack:** Next.js 16.2.9, React 19.2.4, TypeScript, Tailwind CSS 4, Node source-regression tests.

## Global Constraints

- Interpreted financial data must never affect the dashboard before explicit confirmation.
- Preserve original note text, detected data, investment destinations, intent, impulse, core-expense, ignored, date, amount, and currency editing.
- Keep high-risk anti-error guidance, missing-destination warnings, errors, and reconfirmation warnings visible.
- Do not modify parser behavior, financial formulas, persistence, Supabase, routing, or dependencies.
- Do not use browser previews; verify from source and terminal checks.

---

### Task 1: Protect the compact Notes contract

**Files:**
- Create: `tests/financial-notes-compact-ui-regression.mjs`

**Interfaces:**
- Consumes: source text from `financial-notes-module.tsx` and `detected-data-panel.tsx`.
- Produces: a focused regression command runnable with `node tests/financial-notes-compact-ui-regression.mjs`.

- [ ] **Step 1: Write the failing source regression**

The test must assert all of the following exact contracts:

```js
assert(notesSource.includes('type NotesMobileView = "notes" | "editor" | "detected"'));
assert(notesSource.includes("quickCaptureOpen"));
assert(notesSource.includes('aria-controls="quick-capture-actions"'));
assert(!notesSource.includes("<PreviewStat"));
assert(notesSource.includes("sticky bottom-0"));
assert(detectedSource.includes("detailsOpen"));
assert(detectedSource.includes("detected-item-details-"));
assert(detectedSource.includes("anti-error-details-"));
assert(detectedSource.includes("debt-details-"));
assert(detectedSource.includes("income-suggestion-details-"));
assert(detectedSource.includes("active={item.impulse}"));
assert(detectedSource.includes('FieldRow label="Destino"'));
```

- [ ] **Step 2: Run the test and verify RED**

Run `node tests/financial-notes-compact-ui-regression.mjs`.

Expected: FAIL on the missing `NotesMobileView` contract.

### Task 2: Compact the Notes workspace

**Files:**
- Modify: `src/components/financial-notes-module.tsx`

**Interfaces:**
- Consumes: current note state, folder state, `selectedSummary`, `confirmableCount`, save status, quote status, and existing callbacks.
- Produces: `NotesMobileView`, `mobileNotesView`, `quickCaptureOpen`, compact header, mobile tabs, shorter editor, and sticky confirmation summary.

- [ ] **Step 1: Add local presentation state**

```ts
type NotesMobileView = "notes" | "editor" | "detected";

const [mobileNotesView, setMobileNotesView] =
  useState<NotesMobileView>("editor");
const [quickCaptureOpen, setQuickCaptureOpen] = useState(false);
```

- [ ] **Step 2: Replace permanent header metadata with contextual state**

Keep `Notas` and `Nueva nota`. Render the save pill only for saving/error states and the USD quote only when the selected note or a detected item uses UYU. Keep the existing inline error region.

- [ ] **Step 3: Add mobile workspace tabs**

Render three `button` controls labelled `Notas`, `Editor`, and `Detectados {summary.total}` with `aria-pressed`. Below `lg`, show only the selected workspace; at `lg` and above preserve folders, list, editor, and detected-data layout.

- [ ] **Step 4: Collapse quick capture and remove the metric grid**

Use a real button with:

```tsx
aria-controls="quick-capture-actions"
aria-expanded={quickCaptureOpen}
```

Remove the five `PreviewStat` blocks. Reduce editor minimum heights to `min-h-[360px] sm:min-h-[430px] xl:min-h-[520px]`.

- [ ] **Step 5: Make the confirmation bar compact and sticky**

Use `sticky bottom-0 z-10`. Keep confirmed/reconfirmation warnings unchanged. For normal drafts show confirmable count, review count, and freedom impact in one compact row next to `Borrar nota` and `Confirmar`.

### Task 3: Add progressive disclosure to detected items

**Files:**
- Modify: `src/components/financial-notes/detected-data-panel.tsx`

**Interfaces:**
- Consumes: current `DetectedFinancialItem`, investment destinations, anti-error review, debt analysis, and income suggestion.
- Produces: editable detail disclosure and separate advisory disclosures without changing item patches or confirmability.

- [ ] **Step 1: Import `useState` and add item-detail state**

```ts
import { useState, type ReactNode } from "react";

const [detailsOpen, setDetailsOpen] = useState(false);
const detailsId = `detected-item-details-${item.id}`;
```

- [ ] **Step 2: Keep the decision summary permanently visible**

Always show type, formatted amount, source text, date, intent, confirmability warning, freedom impact, `Ignorar`, and editable `Clave` and `Impulsivo` toggles. If an investment lacks a destination, keep its destination select outside the collapsed region.

- [ ] **Step 3: Move secondary fields behind `Editar detalles`**

Wrap type, destination when already selected, amount, date, state, recurring, and currency controls in a region controlled by a button with `aria-expanded` and `aria-controls={detailsId}`.

- [ ] **Step 4: Collapse advisory analysis without hiding its conclusion**

For anti-error, debt, and income suggestions, keep risk/action and one or two primary values visible. Put full signals, checklists, calculations, and allocation details in regions identified by `anti-error-details-${item.id}`, `debt-details-${debt.kind}`, and `income-suggestion-details-${item.id}`. High-risk anti-error starts expanded.

### Task 4: Record and verify the change

**Files:**
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: completed compact Notes behavior.
- Produces: one Unreleased entry.

- [ ] **Step 1: Add the changelog entry**

```markdown
* Notas reduce encabezados, resumenes duplicados y altura permanente; en movil separa lista, editor y detectados, y mantiene confirmacion, impulso y alertas financieras visibles con detalle bajo demanda.
```

- [ ] **Step 2: Run focused verification**

Run:

```powershell
node tests/financial-notes-compact-ui-regression.mjs
npx eslint src/components/financial-notes-module.tsx src/components/financial-notes/detected-data-panel.tsx tests/financial-notes-compact-ui-regression.mjs
npx tsc -p tsconfig.json --noEmit
git diff --check -- src/components/financial-notes-module.tsx src/components/financial-notes/detected-data-panel.tsx tests/financial-notes-compact-ui-regression.mjs CHANGELOG.md
```

Expected: all commands exit with code 0. Keep concurrent staged or unstaged work outside these exact changes untouched.

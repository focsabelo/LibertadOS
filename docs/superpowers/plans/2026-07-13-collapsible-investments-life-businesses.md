# Collapsible Investments, Life, and Businesses Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Shorten Inversiones, Vida, and Negocios propios while keeping each module's summary and primary status visible.

**Architecture:** Add local presentation state only. Inversiones conditionally renders the bot's operational editor, Vida derives one selected area from its existing selection state, and Negocios propios uses one expanded business id while preserving all parent-owned financial data.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, source-level Node regression tests.

## Global Constraints

- Do not change financial formulas, persistence, or confirmation behavior.
- Do not add dependencies.
- Do not use a browser preview or browser testing.
- Preserve all unrelated working-tree changes.
- Update `CHANGELOG.md` because this is a user-facing behavior change.

---

### Task 1: Disclosure regression test

**Files:**
- Create: `tests/collapsible-sections-ui-regression.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: source files for portfolio, life wheel, and owned businesses.
- Produces: a focused regression command that fails until all three disclosure patterns exist.

- [ ] **Step 1: Write the failing source-level assertions**

```ts
assert(portfolioSource.includes("botDetailsOpen"));
assert(portfolioSource.includes('aria-controls="bot-operational-details"'));
assert(lifeSource.includes("area={selectedArea}"));
assert(!lifeSource.includes("area={area}"));
assert(businessSource.includes("expandedBusinessId"));
assert(businessSource.includes("aria-expanded={expanded}"));
```

- [ ] **Step 2: Register and run the test to verify RED**

Run the project TypeScript compilation into `.tmp/collapsible-ui-tests`, then run the compiled test. Expected: failure on the missing portfolio disclosure assertion.

- [ ] **Step 3: Keep the test unchanged while implementing Tasks 2-4**

The assertions describe the approved UI behavior and must not be weakened to match implementation accidents.

---

### Task 2: Collapsible investment bot

**Files:**
- Modify: `src/components/libertad-dashboard/portfolio-panel.tsx`

**Interfaces:**
- Consumes: existing `BotOpera24hsPanel` props and analyses.
- Produces: local `botDetailsOpen` state and an accessible button controlling `bot-operational-details`.

- [ ] **Step 1: Make the component client-capable and add local state**

```tsx
"use client";
import { useState } from "react";
const [botDetailsOpen, setBotDetailsOpen] = useState(false);
```

- [ ] **Step 2: Keep three bot summary values visible**

Render operational capital, current-month result, and pending capital above the disclosure boundary.

- [ ] **Step 3: Add the accessible disclosure control**

```tsx
<button
  aria-controls="bot-operational-details"
  aria-expanded={botDetailsOpen}
  onClick={() => setBotDetailsOpen((current) => !current)}
>
  {botDetailsOpen ? "Ocultar operativa" : "Ver operativa"}
</button>
```

- [ ] **Step 4: Conditionally render the existing form, metrics, chart, and history**

Wrap the long operational body in `botDetailsOpen ? <div id="bot-operational-details">…</div> : null` without changing callbacks or calculations.

---

### Task 3: Single selected life-area editor

**Files:**
- Modify: `src/components/libertad-dashboard/life-wheel-panel.tsx`

**Interfaces:**
- Consumes: existing `selectedAreaKey`, `areas`, and update callbacks.
- Produces: one derived `selectedArea` and one visible `LifeAreaEditor`.

- [ ] **Step 1: Derive the selected area with a safe fallback**

```tsx
const selectedArea =
  areas.find((area) => areaKey(area) === selectedAreaKey) ?? areas[0];
```

- [ ] **Step 2: Replace the nine simultaneous editors**

Remove the family/editor map and render `LifeAreaEditor` only for `selectedArea`; keep the wheel and quick-reading selectors unchanged.

- [ ] **Step 3: Adjust the section heading and helper copy**

Explain that the user selects an area above and edits its current state and vision below.

---

### Task 4: Expandable owned-business cards

**Files:**
- Modify: `src/components/libertad-dashboard.tsx`
- Modify: `src/components/libertad-dashboard/owned-businesses-panel.tsx`

**Interfaces:**
- Consumes: `OwnedBusiness[]`, `onChange`, `onRemove`, and an updated `onAdd: () => string`.
- Produces: `expandedBusinessId`, compact summaries, and one visible editor at a time.

- [ ] **Step 1: Return the created id from the parent add function**

```tsx
function addOwnedBusiness() {
  const business = createOwnedBusiness();
  setOwnedBusinesses((current) => [...current, business]);
  return business.id;
}
```

- [ ] **Step 2: Add local expansion state and open newly added businesses**

```tsx
const [expandedBusinessId, setExpandedBusinessId] = useState<string | null>(
  businesses.length === 1 ? businesses[0].id : null,
);
```

The add button calls `onAdd()`, receives the id, and expands that business.

- [ ] **Step 3: Render a compact business header**

Show name, status, monthly profit, cash, and debt with a button using `aria-expanded` and `aria-controls`.

- [ ] **Step 4: Conditionally render existing editable fields**

Render the current form only when `expanded` is true. Toggling another business replaces `expandedBusinessId`, so only one editor is visible.

---

### Task 5: Verification and changelog

**Files:**
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: completed UI changes and regression test.
- Produces: verified, documented behavior.

- [ ] **Step 1: Run the focused test to verify GREEN**

Run the compiled `collapsible-sections-ui-regression` test. Expected: exit code 0.

- [ ] **Step 2: Run focused lint**

```powershell
npx eslint src/components/libertad-dashboard/portfolio-panel.tsx src/components/libertad-dashboard/life-wheel-panel.tsx src/components/libertad-dashboard/owned-businesses-panel.tsx src/components/libertad-dashboard.tsx tests/collapsible-sections-ui-regression.ts
```

Expected: exit code 0 with no errors.

- [ ] **Step 3: Add a concise changelog entry**

Describe the three progressive-disclosure changes without claiming formula or persistence changes.

- [ ] **Step 4: Review only scoped diffs and check whitespace**

Run `git diff --check` and inspect diffs for the files listed in this plan. Do not stage, revert, or include unrelated changes.

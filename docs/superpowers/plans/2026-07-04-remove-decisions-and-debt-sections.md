# Remove Decisions and Debt Sections Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the dedicated Decisions and Debt sections while preserving all financial logic and stored data.

**Architecture:** Keep the domain modules and persisted records untouched. Restrict the change to navigation configuration, dashboard rendering, debt-alert routing, regression coverage, and release notes.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS, Node regression scripts

---

### Task 1: Lock the removed-section behavior with a regression

**Files:**
- Modify: `tests/navigation-modules-regression.ts`

- [ ] **Step 1: Write the failing navigation assertions**

Add assertions that neither module list exposes `decisiones` or `deuda`, that `libertad-dashboard.tsx` contains neither panel name, and that the debt-attention branch routes to `margen`.

```ts
assert(
  !moduleIds.includes("decisiones") && !moduleLabels.includes("Decisiones"),
  "application navigation should not expose Decisions",
);
assert(
  !moduleIds.includes("deuda") && !moduleLabels.includes("Deuda"),
  "application navigation should not expose Debt",
);
assert(
  !dashboardSource.includes("DecisionModePanel") &&
    !dashboardSource.includes("DebtLoadPanel"),
  "dashboard should not render removed Decisions or Debt sections",
);
assert(
  dashboardSource.includes('const primaryActionSection: AppSection = needsDebtAttention\n    ? "margen"'),
  "debt attention should open Margin after removing the Debt section",
);
```

- [ ] **Step 2: Run the focused regression and verify RED**

Run:

```powershell
npx tsc -p tsconfig.json --noEmit false --module commonjs --moduleResolution node --outDir .tmp/parser-tests
node .tmp/parser-tests/tests/navigation-modules-regression.js
```

Expected: FAIL because Decisions and Debt are still exposed.

### Task 2: Remove both dedicated sections

**Files:**
- Modify: `src/components/libertad-dashboard/types.ts`
- Modify: `src/components/libertad-dashboard.tsx`

- [ ] **Step 1: Remove the section identifiers and navigation entries**

Delete `"decisiones"` and `"deuda"` from `AppSection`, and delete their objects from `secondaryModules`.

- [ ] **Step 2: Remove dedicated panel imports and render branches**

Remove `DecisionModePanel` and `DebtLoadPanel` imports, then delete the corresponding `activeSection` render blocks.

- [ ] **Step 3: Keep debt alerts functional through Margin**

Change only the debt-specific action copy and destination:

```ts
const weeklyAction = needsDebtAttention
  ? "Abrir margen y revisar la presion mensual de deuda."
  : needsMarginAttention
    ? "Abrir margen y revisar gastos fijos o deuda."
    : needsIncomeIncreaseAttention
      ? "Abrir politica y separar el dinero nuevo antes de subir gastos."
      : needsLifestyleAttention
        ? "Abrir revision y revisar inflacion de vida."
        : needsMonthlyReviewAttention
          ? monthlyReview.primaryAction
          : needsPortfolioAttention
            ? "Abrir inversiones y corregir objetivos hasta 100%."
            : weeklyExecution.recommendation;

const primaryActionSection: AppSection = needsDebtAttention
  ? "margen"
  : needsMarginAttention
    ? "margen"
    : needsIncomeIncreaseAttention
      ? "politica"
      : needsLifestyleAttention
        ? "revision"
        : needsMonthlyReviewAttention
          ? "revision"
          : needsPortfolioAttention
            ? "cartera"
            : needsWeeklyExecution
              ? "revision"
              : isGuidedEmptyState
                ? "configuracion"
                : "notas";
```

- [ ] **Step 4: Run the focused regression and verify GREEN**

Run:

```powershell
node .tmp/parser-tests/tests/navigation-modules-regression.js
```

Expected: PASS with no output.

### Task 3: Record and verify the user-facing change

**Files:**
- Modify: `CHANGELOG.md`

- [ ] **Step 1: Add the release note**

Add this item under `Unreleased`:

```md
* La navegacion elimina las secciones dedicadas Decisiones y Deuda; las alertas de deuda ahora llevan a Margen sin alterar calculos ni datos confirmados.
```

- [ ] **Step 2: Run the relevant full regression command**

Run:

```powershell
npm run test:parser
```

Expected: all regression suites pass, including `navigation-modules-regression.js`.

- [ ] **Step 3: Review the scoped diff**

Run:

```powershell
git diff --check
git diff -- src/components/libertad-dashboard/types.ts src/components/libertad-dashboard.tsx tests/navigation-modules-regression.ts CHANGELOG.md
git status --short
```

Expected: no whitespace errors; only the intended task files plus pre-existing unrelated changes appear.

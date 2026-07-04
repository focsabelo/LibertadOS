# Portfolio Allocation Comparison Chart Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an accessible Actual-versus-Objective allocation chart to Inversiones without changing portfolio calculations, persistence, or any other module.

**Architecture:** Derive a small presentation model from the existing `TargetPortfolioAnalysis` through a pure function, then render it in a focused React component. The portfolio panel integrates the component below its summary metrics, while existing editable rows remain the source of exact inputs and Supabase persistence remains untouched.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, existing Node/TypeScript regression harness; no new dependencies.

---

## File map

- Create `src/components/libertad-dashboard/portfolio-allocation-model.ts`: pure normalization and width calculations for chart segments.
- Create `src/components/libertad-dashboard/portfolio-allocation-comparison.tsx`: accessible, responsive visual component.
- Modify `src/components/libertad-dashboard/portfolio-panel.tsx`: render the comparison after the portfolio summary cards.
- Create `tests/portfolio-allocation-chart-regression.ts`: regression coverage for zero holdings and invalid target totals.
- Modify `package.json`: include the new regression in `npm run test:parser`.
- Modify `CHANGELOG.md`: record the user-facing chart.

### Task 1: Build the allocation presentation model with TDD

**Files:**
- Create: `tests/portfolio-allocation-chart-regression.ts`
- Create: `src/components/libertad-dashboard/portfolio-allocation-model.ts`
- Modify: `package.json`

- [ ] **Step 1: Write the failing regression test**

Create `tests/portfolio-allocation-chart-regression.ts`:

```ts
import { buildPortfolioAllocationModel } from "../src/components/libertad-dashboard/portfolio-allocation-model";
import type { TargetPortfolioAnalysis } from "../src/lib/finance";

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

function analysisWithTargets(
  targets: Array<{
    assetClass: string;
    label: string;
    currentPercent: number;
    targetPercent: number;
  }>,
  totalCurrentAmount = 1_000,
): TargetPortfolioAnalysis {
  const assets = targets.map((asset) => ({
    ...asset,
    isCustom: false,
    snapshotAmount: 0,
    movementAmount: 0,
    currentAmount: (totalCurrentAmount * asset.currentPercent) / 100,
    currentSource: "snapshot" as const,
    expectedAmount: (totalCurrentAmount * asset.targetPercent) / 100,
    imbalanceAmount: 0,
    imbalancePercent: asset.currentPercent - asset.targetPercent,
    status:
      asset.currentPercent > asset.targetPercent
        ? ("sobrepeso" as const)
        : asset.currentPercent < asset.targetPercent
          ? ("bajo_peso" as const)
          : ("alineado" as const),
  }));
  const targetTotalPercent = assets.reduce(
    (total, asset) => total + asset.targetPercent,
    0,
  );

  return {
    assets,
    policy: {
      monthlyContributionTarget: 0,
      salaryInvestmentPercent: 0,
      rebalanceTolerancePercent: 5,
      rebalanceFrequency: "mensual",
      automaticInvestmentRule: "",
      indexCoreRule: "",
      incomeIncreaseRule: "",
      weeklyReviewRule: "",
      drawdownRule: "",
      strongRallyRule: "",
      bitcoinRule: "",
      goldRule: "",
      individualStocksRule: "",
      realEstateRule: "",
      noTouchRule: "",
      changeFriction: "none",
    },
    targetTotalPercent,
    targetWarning: targetTotalPercent !== 100,
    totalCurrentAmount,
    alignedCount: assets.filter((asset) => asset.status === "alineado").length,
    overweightCount: assets.filter((asset) => asset.status === "sobrepeso").length,
    underweightCount: assets.filter((asset) => asset.status === "bajo_peso").length,
  };
}

const withEmptyHolding = buildPortfolioAllocationModel(
  analysisWithTargets([
    { assetClass: "etf_usa", label: "ETF USA", currentPercent: 100, targetPercent: 60 },
    { assetClass: "oro", label: "Oro", currentPercent: 0, targetPercent: 40 },
  ]),
);

assert(
  withEmptyHolding.segments.length === 2,
  "the chart model should retain target assets with zero current allocation",
);
assert(
  withEmptyHolding.segments[1]?.currentWidthPercent === 0 &&
    withEmptyHolding.segments[1]?.targetWidthPercent === 40,
  "a missing holding should remain visible in the objective allocation",
);

const underAllocated = buildPortfolioAllocationModel(
  analysisWithTargets([
    { assetClass: "etf_usa", label: "ETF USA", currentPercent: 60, targetPercent: 50 },
    { assetClass: "oro", label: "Oro", currentPercent: 40, targetPercent: 30 },
  ]),
);

assert(
  underAllocated.unassignedTargetPercent === 20 &&
    underAllocated.unassignedTargetWidthPercent === 20,
  "targets below 100% should expose the unassigned portion",
);

const overAllocated = buildPortfolioAllocationModel(
  analysisWithTargets([
    { assetClass: "etf_usa", label: "ETF USA", currentPercent: 60, targetPercent: 70 },
    { assetClass: "oro", label: "Oro", currentPercent: 40, targetPercent: 50 },
  ]),
);
const overAllocatedWidth = overAllocated.segments.reduce(
  (total, segment) => total + segment.targetWidthPercent,
  0,
);

assert(
  overAllocated.excessTargetPercent === 20,
  "targets above 100% should report the exact excess",
);
assert(
  Math.abs(overAllocatedWidth - 100) < 0.001,
  "targets above 100% should scale proportionally into the available width",
);

const withoutCapital = buildPortfolioAllocationModel(
  analysisWithTargets(
    [{ assetClass: "etf_usa", label: "ETF USA", currentPercent: 0, targetPercent: 100 }],
    0,
  ),
);

assert(
  withoutCapital.hasCurrentAllocation === false &&
    withoutCapital.hasTargetAllocation === true,
  "the chart should distinguish missing current capital from configured targets",
);
```

- [ ] **Step 2: Register and run the test to verify RED**

In `package.json`, append the new compiled test before the final cleanup command:

```json
"test:parser": "node -e \"require('fs').rmSync('.tmp/parser-tests',{recursive:true,force:true})\" && tsc -p tsconfig.json --noEmit false --module commonjs --moduleResolution node --outDir .tmp/parser-tests && node .tmp/parser-tests/tests/parser-regression.js && node .tmp/parser-tests/tests/money-regression.js && node .tmp/parser-tests/tests/fixed-monthly-expenses-regression.js && node .tmp/parser-tests/tests/fire-levers-regression.js && node .tmp/parser-tests/tests/freedom-progress-regression.js && node .tmp/parser-tests/tests/debt-finance-regression.js && node .tmp/parser-tests/tests/finance-structure-regression.js && node .tmp/parser-tests/tests/auth-state-regression.js && node .tmp/parser-tests/tests/supabase-persistence-regression.js && node .tmp/parser-tests/tests/navigation-modules-regression.js && node .tmp/parser-tests/tests/portfolio-allocation-chart-regression.js && node -e \"require('fs').rmSync('.tmp/parser-tests',{recursive:true,force:true})\""
```

Run:

```powershell
npm run test:parser
```

Expected: TypeScript fails because `portfolio-allocation-model.ts` and `buildPortfolioAllocationModel` do not exist.

- [ ] **Step 3: Implement the minimal pure model**

Create `src/components/libertad-dashboard/portfolio-allocation-model.ts`:

```ts
import type {
  PortfolioBalanceStatus,
  TargetPortfolioAnalysis,
} from "@/lib/finance";

export type PortfolioAllocationSegment = {
  assetClass: string;
  label: string;
  currentPercent: number;
  targetPercent: number;
  currentWidthPercent: number;
  targetWidthPercent: number;
  status: PortfolioBalanceStatus;
};

export type PortfolioAllocationModel = {
  segments: PortfolioAllocationSegment[];
  hasCurrentAllocation: boolean;
  hasTargetAllocation: boolean;
  unassignedTargetPercent: number;
  unassignedTargetWidthPercent: number;
  excessTargetPercent: number;
};

function normalizedPercent(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

export function buildPortfolioAllocationModel(
  analysis: TargetPortfolioAnalysis,
): PortfolioAllocationModel {
  const targetTotal = normalizedPercent(analysis.targetTotalPercent);
  const targetScale = Math.max(100, targetTotal);
  const hasCurrentAllocation =
    analysis.totalCurrentAmount > 0 &&
    analysis.assets.some((asset) => normalizedPercent(asset.currentPercent) > 0);
  const hasTargetAllocation = targetTotal > 0;

  return {
    segments: analysis.assets.map((asset) => {
      const currentPercent = normalizedPercent(asset.currentPercent);
      const targetPercent = normalizedPercent(asset.targetPercent);

      return {
        assetClass: asset.assetClass,
        label: asset.label,
        currentPercent,
        targetPercent,
        currentWidthPercent: hasCurrentAllocation ? currentPercent : 0,
        targetWidthPercent:
          hasTargetAllocation && targetScale > 0
            ? (targetPercent / targetScale) * 100
            : 0,
        status: asset.status,
      };
    }),
    hasCurrentAllocation,
    hasTargetAllocation,
    unassignedTargetPercent: Math.max(0, 100 - targetTotal),
    unassignedTargetWidthPercent: Math.max(0, 100 - targetTotal),
    excessTargetPercent: Math.max(0, targetTotal - 100),
  };
}
```

- [ ] **Step 4: Run the regression suite to verify GREEN**

Run:

```powershell
npm run test:parser
```

Expected: all regression scripts finish with exit code 0 and `.tmp/parser-tests` is removed.

- [ ] **Step 5: Commit the model and regression**

```powershell
git add -- package.json tests/portfolio-allocation-chart-regression.ts src/components/libertad-dashboard/portfolio-allocation-model.ts
git diff --cached --check
git commit -m "test: cover portfolio allocation chart model"
```

### Task 2: Render and integrate the comparison chart

**Files:**
- Create: `src/components/libertad-dashboard/portfolio-allocation-comparison.tsx`
- Modify: `src/components/libertad-dashboard/portfolio-panel.tsx`

- [ ] **Step 1: Create the focused visual component**

Create `src/components/libertad-dashboard/portfolio-allocation-comparison.tsx`:

```tsx
import type { TargetPortfolioAnalysis } from "@/lib/finance";
import { percentFormatter } from "./formatting";
import { buildPortfolioAllocationModel } from "./portfolio-allocation-model";

const segmentTones = [
  { bar: "bg-emerald-700", dot: "bg-emerald-700" },
  { bar: "bg-sky-700", dot: "bg-sky-700" },
  { bar: "bg-amber-600", dot: "bg-amber-600" },
  { bar: "bg-stone-700", dot: "bg-stone-700" },
  { bar: "bg-rose-700", dot: "bg-rose-700" },
  { bar: "bg-cyan-700", dot: "bg-cyan-700" },
  { bar: "bg-lime-700", dot: "bg-lime-700" },
] as const;

const statusLabels = {
  sobrepeso: "Sobrepeso",
  bajo_peso: "Bajo peso",
  alineado: "Alineado",
} as const;

export function PortfolioAllocationComparison({
  analysis,
}: {
  analysis: TargetPortfolioAnalysis;
}) {
  const model = buildPortfolioAllocationModel(analysis);

  return (
    <figure
      aria-labelledby="portfolio-allocation-title"
      className="mt-5 rounded-md border border-stone-200 bg-stone-50 p-4 sm:p-5"
    >
      <figcaption>
        <p
          id="portfolio-allocation-title"
          className="text-sm font-semibold text-stone-950"
        >
          Actual vs objetivo
        </p>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-stone-600">
          Compara la distribucion del capital cargado con la asignacion que
          definiste. Las filas de abajo siguen siendo la fuente editable.
        </p>
      </figcaption>

      <div aria-hidden="true" className="mt-5 grid gap-4">
        <AllocationBar
          emptyLabel="Sin capital cargado"
          hasAllocation={model.hasCurrentAllocation}
          label="Actual"
          segments={model.segments.map((segment, index) => ({
            key: segment.assetClass,
            tone: segmentTones[index % segmentTones.length].bar,
            width: segment.currentWidthPercent,
          }))}
        />
        <AllocationBar
          emptyLabel="Sin objetivos configurados"
          hasAllocation={model.hasTargetAllocation}
          label="Objetivo"
          segments={[
            ...model.segments.map((segment, index) => ({
              key: segment.assetClass,
              tone: segmentTones[index % segmentTones.length].bar,
              width: segment.targetWidthPercent,
            })),
            ...(model.unassignedTargetWidthPercent > 0
              ? [
                  {
                    key: "unassigned",
                    tone: "bg-stone-200",
                    width: model.unassignedTargetWidthPercent,
                  },
                ]
              : []),
          ]}
        />
      </div>

      {model.excessTargetPercent > 0 ? (
        <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-950">
          Exceso +{percentFormatter.format(model.excessTargetPercent)}%. La
          barra objetivo se escala para mostrar la proporcion configurada.
        </p>
      ) : null}

      <ul className="mt-5 grid gap-2 lg:grid-cols-2">
        {model.segments.map((segment, index) => (
          <li
            key={segment.assetClass}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-stone-200 bg-white px-3 py-2.5"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden="true"
                className={`size-2.5 shrink-0 rounded-sm ${segmentTones[index % segmentTones.length].dot}`}
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-stone-900">
                  {segment.label}
                </p>
                <p className="mt-0.5 text-xs text-stone-500">
                  {statusLabels[segment.status]}
                </p>
              </div>
            </div>
            <p className="libertad-number shrink-0 text-right text-xs font-semibold text-stone-700">
              {percentFormatter.format(segment.currentPercent)}% /{" "}
              {percentFormatter.format(segment.targetPercent)}%
            </p>
          </li>
        ))}
        {model.unassignedTargetPercent > 0 ? (
          <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-dashed border-stone-300 bg-white px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-sm bg-stone-200"
              />
              <p className="text-sm font-semibold text-stone-700">Sin asignar</p>
            </div>
            <p className="libertad-number text-xs font-semibold text-stone-600">
              {percentFormatter.format(model.unassignedTargetPercent)}%
            </p>
          </li>
        ) : null}
      </ul>

      <p className="mt-3 text-xs leading-5 text-stone-500">
        En cada fila: porcentaje actual / porcentaje objetivo.
      </p>
    </figure>
  );
}

function AllocationBar({
  emptyLabel,
  hasAllocation,
  label,
  segments,
}: {
  emptyLabel: string;
  hasAllocation: boolean;
  label: string;
  segments: Array<{ key: string; tone: string; width: number }>;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-stone-700">{label}</span>
        {!hasAllocation ? (
          <span className="text-xs font-medium text-stone-500">{emptyLabel}</span>
        ) : null}
      </div>
      <div className="flex h-7 overflow-hidden rounded-md border border-stone-300 bg-white">
        {hasAllocation
          ? segments.map((segment) =>
              segment.width > 0 ? (
                <span
                  key={segment.key}
                  className={segment.tone}
                  style={{ width: `${segment.width}%` }}
                />
              ) : null,
            )
          : null}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Integrate the chart into Inversiones**

Add this import to `src/components/libertad-dashboard/portfolio-panel.tsx`:

```tsx
import { PortfolioAllocationComparison } from "./portfolio-allocation-comparison";
```

Insert the component immediately after the summary-card grid and before `<BotOpera24hsPanel>`:

```tsx
      <PortfolioAllocationComparison analysis={analysis} />

      <BotOpera24hsPanel
```

- [ ] **Step 3: Run focused static verification**

Run:

```powershell
npx eslint src/components/libertad-dashboard/portfolio-allocation-model.ts src/components/libertad-dashboard/portfolio-allocation-comparison.tsx src/components/libertad-dashboard/portfolio-panel.tsx tests/portfolio-allocation-chart-regression.ts
npx tsc --noEmit
```

Expected: both commands exit with code 0 and no diagnostics.

- [ ] **Step 4: Inspect the live responsive states**

With `npm run dev` still available at `http://localhost:3000`, inspect Inversiones at desktop and mobile widths.

Verify:

- Actual and Objetivo share the same segment order and colors.
- Assets with zero current allocation remain in the legend.
- The legend changes from two columns to one column on a narrow viewport.
- An objective total below 100% shows `Sin asignar`.
- An objective total above 100% shows `Exceso +X%` without overflowing.
- With no current capital, the objective remains visible and Actual says `Sin capital cargado`.
- Existing target and amount inputs still update the visual immediately.
- Focus rings and editing behavior in the existing rows are unchanged.

- [ ] **Step 5: Commit the visual integration**

```powershell
git add -- src/components/libertad-dashboard/portfolio-allocation-comparison.tsx src/components/libertad-dashboard/portfolio-panel.tsx
git diff --cached --check
git commit -m "feat: visualize portfolio allocation targets"
```

### Task 3: Record and verify the user-facing change

**Files:**
- Modify: `CHANGELOG.md`

- [ ] **Step 1: Add the changelog entry**

Add this bullet at the top of `## Unreleased` in `CHANGELOG.md`:

```markdown
* Inversiones compara visualmente la asignacion actual con la objetivo, conserva clases sin capital y hace explicitos los porcentajes sin asignar o excedidos.
```

- [ ] **Step 2: Run final proportional verification**

Run:

```powershell
npm run test:parser
npm run lint
git diff --check
git status --short
```

Expected:

- Regression suite exits 0.
- ESLint exits 0 with no errors.
- `git diff --check` reports no whitespace errors.
- Status contains only the intended changelog change plus any pre-existing unrelated user changes; no secrets or generated `.tmp` files are staged.

- [ ] **Step 3: Commit the changelog**

```powershell
git add -- CHANGELOG.md
git diff --cached --check
git commit -m "docs: note portfolio allocation comparison"
```

- [ ] **Step 4: Report completion**

Report:

- chart behavior and placement;
- verification commands and results;
- commits created;
- files changed;
- push status;
- whether Vercel should deploy automatically if a later push is requested.

Do not push without explicit user permission.

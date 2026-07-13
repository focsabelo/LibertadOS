# Compact Monthly Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Compactar la primera lectura de Revisión mensual, mantener visible el flujo del mes y pasar evolución/comparación a una divulgación accesible cerrada por defecto.

**Architecture:** El cambio permanece dentro de `MonthlyReviewPanel`: conserva el mismo `Props` y los mismos modelos financieros, reorganiza métricas existentes y agrega estado local solo para mostrar u ocultar historia. `MonthlyReviewWaterfall` sigue visible; `MonthlyReviewTrend` y `MonthlyReviewComparison` se renderizan juntos bajo un botón accesible.

**Tech Stack:** Next.js 16.2.9, React 19.2.4, TypeScript, Tailwind CSS 4 y las pruebas existentes ejecutadas con `npm run test:parser`.

## Global Constraints

- Trabajar directamente en `main`, sin crear worktree ni rama adicional.
- No usar navegador ni previsualización local; verificar con código, terminal y feedback del usuario.
- No cambiar fórmulas, tipos financieros, movimientos confirmados, persistencia ni ciclo de cierre mensual.
- No modificar `MonthlyFinancialClosurePanel` ni `WeeklyExecutionPanel`.
- No agregar dependencias.
- Mantener contraste accesible, foco visible y objetivos táctiles de al menos 44 px.
- Preservar los cambios ajenos existentes y no usar `git add .`.

---

### Task 1: Compactar Revisión mensual

**Files:**
- Modify: `tests/monthly-review-trend-regression.ts`
- Modify: `src/components/libertad-dashboard/monthly-review-panel.tsx`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: `MonthlyReviewAnalysis`, `MonthlyReviewTransaction[]`, `MonthlyReviewWaterfall`, `MonthlyReviewTrend`, `MonthlyReviewComparison`, `MetricCard`.
- Produces: el mismo `MonthlyReviewPanel(props: Props)`; no cambia su API pública.

- [ ] **Step 1: Escribir la regresión estructural que exige el resumen compacto**

Reemplazar la aserción actual de estructura de `MonthlyReviewPanel` en `tests/monthly-review-trend-regression.ts` por:

```ts
assert(
  monthlyReviewPanelSource.includes('import { useState } from "react"') &&
    monthlyReviewPanelSource.includes("Resultado del mes") &&
    monthlyReviewPanelSource.includes("Ingresos del mes") &&
    monthlyReviewPanelSource.includes("Gastos del mes") &&
    monthlyReviewPanelSource.includes("Tasa de ahorro") &&
    monthlyReviewPanelSource.includes("Inversion realizada") &&
    monthlyReviewPanelSource.includes("Deuda agregada") &&
    monthlyReviewPanelSource.includes("Compras grandes") &&
    monthlyReviewPanelSource.includes("Compras con impulso"),
  "monthly review should preserve primary and operational figures in a compact hierarchy",
);
assert(
  monthlyReviewPanelSource.includes("historyOpen") &&
    monthlyReviewPanelSource.includes("monthly-review-history-") &&
    monthlyReviewPanelSource.includes("aria-expanded={historyOpen}") &&
    monthlyReviewPanelSource.includes("aria-controls={historyId}") &&
    monthlyReviewPanelSource.includes("Ver evolucion y comparacion") &&
    monthlyReviewPanelSource.includes("MonthlyReviewTrend") &&
    monthlyReviewPanelSource.includes("MonthlyReviewComparison"),
  "monthly history and previous-month comparison should share one accessible disclosure",
);
assert(
  monthlyReviewPanelSource.includes("MonthlyReviewWaterfall") &&
    !monthlyReviewPanelSource.includes("Cierre operativo") &&
    !monthlyReviewPanelSource.includes("<FireRow"),
  "monthly flow should stay visible without the duplicated operational-close card",
);
```

- [ ] **Step 2: Ejecutar la prueba y comprobar que falla por la estructura anterior**

```powershell
npm run test:parser
```

Expected: FAIL en `monthly-review-trend-regression` porque todavía no existen `historyOpen`, el control `Ver evolucion y comparacion` ni la jerarquía compacta.

- [ ] **Step 3: Agregar estado local y retirar la dependencia de `FireRow`**

En `src/components/libertad-dashboard/monthly-review-panel.tsx`, agregar:

```ts
import { useState } from "react";
import { MetricCard } from "@/components/libertad-dashboard/shared-components";
```

Dentro de `MonthlyReviewPanel`, después de construir `trendModel`, agregar:

```ts
const [historyOpen, setHistoryOpen] = useState(false);
const historyId = `monthly-review-history-${analysis.monthKey}`;
```

- [ ] **Step 4: Reemplazar la jerarquía visual del panel**

Mantener el `<section className="grid gap-5">` exterior y reemplazar su contenido por esta única superficie:

```tsx
<div className="libertad-surface rounded-lg p-4 sm:p-5">
  <div className="flex flex-wrap items-start justify-between gap-3">
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <h2 className="text-xl font-semibold text-stone-950">
        Revision mensual
      </h2>
      <span className="text-sm font-medium text-emerald-800">
        {monthlyReviewMonthLabel(analysis.monthKey)}
      </span>
    </div>
    <span
      className={`inline-flex min-h-9 items-center rounded-md border px-3 text-sm font-semibold ${status.classes}`}
    >
      Mes {status.label}
    </span>
  </div>

  <div className="mt-4 grid grid-cols-2 gap-2 xl:grid-cols-4">
    <MetricCard
      label="Resultado del mes"
      value={currencyFormatter.format(analysis.savingsAmount)}
      tone={analysis.savingsAmount >= 0 ? "green" : "red"}
    />
    <MetricCard
      label="Ingresos del mes"
      value={currencyFormatter.format(analysis.monthlyIncome)}
      tone={analysis.monthlyIncome > 0 ? "green" : "neutral"}
    />
    <MetricCard
      label="Gastos del mes"
      value={currencyFormatter.format(analysis.monthlyExpenses)}
      tone={analysis.monthlyExpenses > 0 ? "amber" : "neutral"}
    />
    <MetricCard
      label="Tasa de ahorro"
      value={`${percentFormatter.format(analysis.savingRate)}%`}
      tone={analysis.savingRate >= 20 ? "green" : "amber"}
    />
  </div>

  <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 border-y border-stone-200 py-3">
    <ReviewFact label="Inversion realizada" value={currencyFormatter.format(analysis.investmentAmount)} />
    <ReviewFact label="Deuda agregada" value={currencyFormatter.format(analysis.debtAdded)} />
    <ReviewFact label="Compras grandes" value={analysis.bigPurchaseCount.toString()} />
    <ReviewFact label="Compras con impulso" value={analysis.emotionalPurchaseCount.toString()} />
  </div>

  {analysis.hasConfirmedData ? (
    <MonthlyReviewWaterfall analysis={analysis} />
  ) : null}

  {analysis.hasConfirmedData ? (
    <div className="mt-4 border-t border-stone-200 pt-4">
      <button
        aria-controls={historyId}
        aria-expanded={historyOpen}
        className="min-h-11 w-full rounded-md px-2 text-left text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        type="button"
        onClick={() => setHistoryOpen((open) => !open)}
      >
        {historyOpen
          ? "Ocultar evolucion y comparacion"
          : "Ver evolucion y comparacion"}
      </button>
      {historyOpen ? (
        <div className="mt-3 grid gap-5" id={historyId}>
          <MonthlyReviewTrend currentMonthKey={analysis.monthKey} model={trendModel} />
          <MonthlyReviewComparison
            comparison={trendModel.comparison}
            previousMonthKey={trendModel.previousMonthKey}
          />
        </div>
      ) : null}
    </div>
  ) : null}

  {!analysis.hasConfirmedData ? (
    <div className="mt-5 rounded-md border border-dashed border-stone-300 bg-stone-50 p-4 text-sm leading-6 text-stone-700">
      No hay sueldo confirmado ni movimientos reales para este mes. Carga
      el sueldo en Configuracion y usa Notas para gastos e ingresos extra.
    </div>
  ) : null}
</div>
```

Después de `MonthlyReviewPanel` y antes de `monthlyReviewStatusCopy`, agregar:

```tsx
function ReviewFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-36 items-baseline justify-between gap-2 sm:block">
      <p className="text-xs font-medium text-stone-500">{label}</p>
      <p className="libertad-number text-sm font-semibold text-stone-900 sm:mt-0.5">
        {value}
      </p>
    </div>
  );
}
```

- [ ] **Step 5: Registrar el cambio visible**

Agregar bajo `## Unreleased` en `CHANGELOG.md`:

```md
* Revision mensual compacta resultado, ingresos, gastos y ahorro; mantiene el flujo visible y agrupa evolucion y comparacion bajo demanda.
```

- [ ] **Step 6: Ejecutar las verificaciones enfocadas**

```powershell
npm run test:parser
npx eslint src/components/libertad-dashboard/monthly-review-panel.tsx tests/monthly-review-trend-regression.ts
npx tsc -p tsconfig.json --noEmit
git diff --check -- src/components/libertad-dashboard/monthly-review-panel.tsx tests/monthly-review-trend-regression.ts CHANGELOG.md
```

Expected: todos terminan con código 0; la suite informa que pasan pruebas mensuales y financieras, y ESLint/TypeScript no muestran errores.

- [ ] **Step 7: Revisar alcance y preparar un commit aislado**

```powershell
git diff -- src/components/libertad-dashboard/monthly-review-panel.tsx tests/monthly-review-trend-regression.ts CHANGELOG.md
git status --short
```

Confirmar que no se modificaron fórmulas, persistencia, `MonthlyFinancialClosurePanel` ni `WeeklyExecutionPanel`. Como `CHANGELOG.md` y el árbol ya contienen cambios concurrentes, no hacer commit automático si incluiría trabajo ajeno; informar el estado exacto. Solo si los tres archivos están libres de cambios ajenos:

```powershell
git add -- src/components/libertad-dashboard/monthly-review-panel.tsx tests/monthly-review-trend-regression.ts CHANGELOG.md
git commit -m "feat: compact monthly review"
```

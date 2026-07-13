# Compact Monthly Closure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Compactar el cierre mensual y exigir que el usuario abra la revisión del borrador antes de guardar o iniciar el cierre.

**Architecture:** `MonthlyFinancialClosurePanel` conserva sus props, cálculos y callbacks. Se agrega estado local para divulgar el formulario del borrador, las acciones de borrador se renderizan dentro de esa región y comparación/snapshots se agrupan en un único `details` nativo.

**Tech Stack:** Next.js 16.2.9, React 19.2.4, TypeScript, Tailwind CSS 4 y la suite existente `npm run test:parser`.

## Global Constraints

- Trabajar directamente en `main` y no crear worktree ni rama.
- No usar navegador ni previsualización local.
- No cambiar fórmulas, tipos, callbacks, persistencia, snapshots ni reglas de cierre.
- No modificar `MonthlyReviewPanel` ni `WeeklyExecutionPanel`.
- No agregar dependencias.
- Mantener confirmación explícita para cerrar y reabrir.
- Mantener errores fuera del contenido plegado con `role="alert"`.
- Preservar cambios concurrentes y no usar `git add .`.

---

### Task 1: Cierre mensual compacto y seguro

**Files:**
- Modify: `tests/monthly-financial-closure-regression.ts`
- Modify: `src/components/libertad-dashboard/monthly-financial-closure-panel.tsx`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: `MonthlyFinancialClosurePanel` y sus callbacks existentes `onSaveDraft`, `onClose`, `onReopen`, `onMonthChange`.
- Produces: el mismo `MonthlyFinancialClosurePanel(props: Props)` y dos estados locales de presentación: `reviewOpen: boolean` y `reviewId: string`.

- [ ] **Step 1: Escribir la regresión de divulgación y acciones preservadas**

Agregar a `tests/monthly-financial-closure-regression.ts`:

```ts
import { readFileSync } from "node:fs";

const closurePanelSource = readFileSync(
  "src/components/libertad-dashboard/monthly-financial-closure-panel.tsx",
  "utf8",
);
const reviewBlockStart = closurePanelSource.indexOf("{reviewOpen ? (");
const reviewBlockEnd = closurePanelSource.indexOf(
  '<details className="mt-4',
  reviewBlockStart,
);
const reviewBlock = closurePanelSource.slice(reviewBlockStart, reviewBlockEnd);

assert(
  closurePanelSource.includes("reviewOpen") &&
    closurePanelSource.includes("monthly-closure-review-") &&
    closurePanelSource.includes("aria-expanded={reviewOpen}") &&
    closurePanelSource.includes("aria-controls={reviewId}") &&
    closurePanelSource.includes("Revisar datos del cierre"),
  "draft closure fields should use one accessible disclosure",
);
assert(
  reviewBlockStart >= 0 &&
    reviewBlock.includes("Guardar borrador") &&
    reviewBlock.includes("Cerrar mes") &&
    reviewBlock.includes("Regenerar con datos actuales"),
  "draft actions should only render inside the opened review",
);
assert(
  closurePanelSource.includes("Ver comparacion y detalle") &&
    closurePanelSource.includes("Comparacion con") &&
    closurePanelSource.includes("Ver detalle congelado") === false &&
    closurePanelSource.includes("Reabrir cierre") &&
    closurePanelSource.includes('role="alert"'),
  "comparison, snapshots, reopen, and errors should keep their safe compact states",
);
```

- [ ] **Step 2: Ejecutar la suite y comprobar RED**

```powershell
npm run test:parser
```

Expected: FAIL en la nueva aserción porque todavía no existen `reviewOpen` ni `Revisar datos del cierre`.

- [ ] **Step 3: Agregar estado local y compactar encabezado/métricas**

Después de `confirmationAction`, agregar:

```ts
const [reviewOpen, setReviewOpen] = useState(false);
const reviewId = `monthly-closure-review-${selectedMonthKey}`;
```

Reemplazar el encabezado introductorio por:

```tsx
<div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
  <div>
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="text-xl font-semibold text-stone-950">Cierre mensual</h2>
      <span
        className={`inline-flex min-h-8 items-center rounded-md border px-2.5 text-sm font-semibold ${
          isClosed
            ? "border-emerald-200 bg-emerald-50 text-emerald-900"
            : "border-amber-200 bg-amber-50 text-amber-900"
        }`}
      >
        {isClosed
          ? `Cerrado · version ${workingClosure.version}`
          : savedClosure
            ? `Borrador · version ${workingClosure.version}`
            : "Borrador generado"}
      </span>
    </div>
    <p className="mt-1 text-xs text-stone-500">
      {formatMonth(selectedMonthKey)}
      {workingClosure.closedAt
        ? ` · confirmado ${formatDate(workingClosure.closedAt)}`
        : " · todavia no forma parte del historial"}
    </p>
  </div>
  <label className="grid min-w-48 gap-1 text-sm font-medium text-stone-700">
    Mes a revisar
    <input
      className="min-h-11 rounded-md border border-stone-300 bg-white px-3 text-stone-950 outline-none transition-colors focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
      max={currentMonthKey()}
      type="month"
      value={selectedMonthKey}
      onChange={(event) => onMonthChange(event.target.value)}
    />
  </label>
</div>
```

Eliminar la fila de estado duplicada y cambiar la grilla de métricas a:

```tsx
<div className="mt-4 grid grid-cols-2 gap-2 xl:grid-cols-4">
```

Mantener los cuatro `MetricCard`, pero retirar sus props `detail` para que muestren solo etiqueta y valor.

- [ ] **Step 4: Plegar el formulario y colocar dentro las acciones del borrador**

Reemplazar el encabezado de la sección editable por este botón:

```tsx
<section className="mt-4 border-t border-stone-200 pt-4">
  <button
    aria-controls={reviewId}
    aria-expanded={reviewOpen}
    className="min-h-11 w-full rounded-md px-2 text-left text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
    type="button"
    onClick={() => setReviewOpen((open) => !open)}
  >
    {reviewOpen ? "Ocultar datos del cierre" : "Revisar datos del cierre"}
  </button>
  {reviewOpen ? (
    <div className="mt-3 rounded-md bg-stone-50 p-4 sm:p-5" id={reviewId}>
```

Conservar sin cambios el `editableFields.map(...)` y el `textarea`. Inmediatamente después del `textarea`, renderizar las acciones existentes dentro de la región:

```tsx
{!confirmationAction ? (
  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-stone-200 pt-4">
    <button
      className="min-h-11 rounded-md border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-800 disabled:opacity-50"
      disabled={busy}
      type="button"
      onClick={() => onSaveDraft(workingClosure)}
    >
      {busy ? "Guardando…" : "Guardar borrador"}
    </button>
    {savedClosure ? (
      <button
        className="min-h-11 px-3 text-sm font-semibold text-stone-600 underline decoration-stone-300 underline-offset-4 transition-colors hover:text-stone-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-50"
        disabled={busy}
        type="button"
        onClick={() =>
          setWorkingClosure({
            ...generatedDraft,
            id: savedClosure.id,
            version: savedClosure.version,
            note: workingClosure.note,
          })
        }
      >
        Regenerar con datos actuales
      </button>
    ) : null}
    <button
      className="min-h-11 rounded-md bg-stone-950 px-4 text-sm font-semibold text-white transition-colors hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-950 disabled:opacity-50"
      disabled={busy || !canClose}
      type="button"
      onClick={() => setConfirmationAction("close")}
    >
      Cerrar mes
    </button>
  </div>
) : null}
```

Cerrar `</div>`, el condicional `) : null}` y `</section>`. Para meses cerrados, conservar la nota visible. Eliminar la rama de acciones de borrador del pie original; cuando no hay confirmación, el pie solo debe renderizar `Reabrir cierre` si `isClosed`.

- [ ] **Step 5: Agrupar comparación y snapshots**

Reemplazar las dos regiones actuales por:

```tsx
<details className="mt-4 border-t border-stone-200 pt-4">
  <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700">
    Ver comparacion y detalle
  </summary>
  {comparison && previousClosure ? (
    <section className="mt-4">
      <h3 className="text-base font-semibold text-stone-950">
        Comparacion con {formatMonth(previousClosure.monthKey)}
      </h3>
      <div className="mt-3 grid gap-x-6 gap-y-2 md:grid-cols-2 xl:grid-cols-5">
        <ComparisonRow label="Patrimonio" value={comparison.netWorth} />
        <ComparisonRow label="Capital invertido" value={comparison.investedCapital} />
        <ComparisonRow label="Gasto mensual" value={comparison.monthlyExpenses} inverse />
        <ComparisonRow label="Resultado" value={comparison.monthlyResult} />
        <ComparisonRow label="Deuda total" value={comparison.debtBalance} inverse />
      </div>
    </section>
  ) : null}
  <div className="mt-4 grid gap-3 md:grid-cols-3">
    <SnapshotCount label="Patrimonio" count={workingClosure.wealthSnapshot.length} empty="Sin activos cargados" />
    <SnapshotCount label="Inversiones" count={workingClosure.portfolioSnapshot.length} empty="Sin posiciones cargadas" />
    <SnapshotCount label="Negocios" count={workingClosure.businessesSnapshot.length} empty="Sin negocios cargados" />
  </div>
</details>
```

- [ ] **Step 6: Mantener confirmaciones, errores y reapertura fuera del plegado**

Conservar sin cambios el bloque `error`, el aviso `!canClose && !isClosed` y el bloque `confirmationAction`. Sustituir el `else` final de acciones por:

```tsx
{!confirmationAction && isClosed ? (
  <div className="mt-5 border-t border-stone-200 pt-5">
    <button
      className="min-h-11 rounded-md border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-800 disabled:opacity-50"
      disabled={busy}
      type="button"
      onClick={() => setConfirmationAction("reopen")}
    >
      Reabrir cierre
    </button>
  </div>
) : null}
```

- [ ] **Step 7: Actualizar changelog y verificar GREEN**

Agregar bajo `## Unreleased`:

```md
* El cierre mensual mantiene sus cifras visibles y agrupa la revisión del borrador, sus acciones y el detalle histórico bajo demanda.
```

Ejecutar:

```powershell
npm run test:parser
npx eslint src/components/libertad-dashboard/monthly-financial-closure-panel.tsx tests/monthly-financial-closure-regression.ts
npx tsc -p tsconfig.json --noEmit
git diff --check -- src/components/libertad-dashboard/monthly-financial-closure-panel.tsx tests/monthly-financial-closure-regression.ts CHANGELOG.md
```

Expected: todos terminan con código 0 y la suite conserva las pruebas de fórmula, persistencia y ciclo de cierre.

- [ ] **Step 8: Revisar el diff y no mezclar cambios concurrentes**

```powershell
git diff -- src/components/libertad-dashboard/monthly-financial-closure-panel.tsx tests/monthly-financial-closure-regression.ts CHANGELOG.md
git status --short
```

Confirmar que no cambiaron archivos de fórmulas, persistencia, `MonthlyReviewPanel` ni `WeeklyExecutionPanel`. No hacer commit automático si `CHANGELOG.md` u otro archivo incluye cambios concurrentes; informar el estado exacto.

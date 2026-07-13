# Comparacion mensual sin seccion de estilo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Retirar el panel dedicado a inflacion del estilo de vida y conservar una comparacion compacta contra el mes anterior dentro de Evolucion mensual.

**Architecture:** `buildMonthlyReviewTrendModel` seguira construyendo la serie visible con el sueldo base solo en el mes actual, pero calculara una comparacion separada usando exclusivamente movimientos confirmados con fecha en ambos meses. `MonthlyReviewTrend` renderizara esa comparacion y el dashboard dejara de montar `LifestyleInflationPanel`; el analisis de estilo se conserva internamente porque Politica lo usa para la regla de aumentos.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, regresiones TypeScript ejecutadas por `npm run test:parser`.

## Global Constraints

- No abrir navegador ni localhost.
- No cambiar formulas financieras ni persistencia.
- La comparacion usa solo movimientos reales confirmados y excluye ignorados.
- No agregar dependencias.
- Preservar los cambios locales existentes.

---

### Task 1: Modelo de comparacion mensual

**Files:**
- Modify: `src/components/libertad-dashboard/monthly-review-trend-model.ts`
- Test: `tests/monthly-review-trend-regression.ts`

**Interfaces:**
- Consumes: `MonthlyReviewTransaction[]`, `currentMonthKey: string` y las utilidades financieras existentes.
- Produces: `MonthlyReviewTrendModel.comparison`, opcional, con `previousMonthKey`, `incomeChange`, `outflowsChange`, `resultChange` y `savingRateChange`.

- [ ] **Step 1: Escribir la regresion fallida**

Agregar aserciones que esperen para junio/julio, sin sueldo base historico:

```ts
assert(
  JSON.stringify(model.comparison) === JSON.stringify({
    previousMonthKey: "2026-06",
    incomeChange: -1_500,
    outflowsChange: -100,
    resultChange: -1_400,
    savingRateChange: -244.44,
  }),
  "comparison should use confirmed movements from both calendar months",
);
```

Agregar un caso sin mes anterior que espere `comparison === undefined`.

- [ ] **Step 2: Verificar RED**

Run: compilar a `.tmp/monthly-comparison-tests` y ejecutar `tests/monthly-review-trend-regression.js`.
Expected: FAIL porque `comparison` todavia no existe.

- [ ] **Step 3: Implementar el modelo minimo**

Extender el tipo:

```ts
export type MonthlyReviewTrendComparison = {
  previousMonthKey: string;
  incomeChange: number;
  outflowsChange: number;
  resultChange: number;
  savingRateChange: number;
};
```

Antes de incorporar `confirmedMonthlyIncome`, tomar los totales del mes actual y del calendario anterior. Crear `comparison` solo si ambos existen; calcular resultados y tasas de ahorro, redondeando a dos decimales.

- [ ] **Step 4: Verificar GREEN**

Run: el mismo comando enfocado.
Expected: PASS.

---

### Task 2: Integracion visual y retiro del panel dedicado

**Files:**
- Modify: `src/components/libertad-dashboard/monthly-review-trend.tsx`
- Modify: `src/components/libertad-dashboard.tsx`
- Modify: `src/components/libertad-dashboard/financial-health-panels.tsx`
- Modify: `tests/monthly-review-trend-regression.ts`
- Modify: `tests/navigation-modules-regression.ts`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: `MonthlyReviewTrendModel.comparison` de Task 1.
- Produces: una franja `Contra el mes anterior` dentro de `MonthlyReviewTrend` y elimina el render dedicado de `LifestyleInflationPanel`.

- [ ] **Step 1: Escribir regresiones fallidas de integracion**

Exigir que `monthly-review-trend.tsx` incluya `Contra el mes anterior`, `Ingresos`, `Gastos`, `Resultado` y `Tasa de ahorro`. Exigir que `libertad-dashboard.tsx` no incluya `LifestyleInflationPanel` y que `financial-health-panels.tsx` tampoco lo exporte.

- [ ] **Step 2: Verificar RED**

Run: el comando enfocado de TypeScript y las dos regresiones.
Expected: FAIL por presencia del panel y ausencia de la franja.

- [ ] **Step 3: Implementar la franja compacta**

Renderizar antes de las filas mensuales:

```tsx
<section className="mt-4 border-y border-stone-200 py-4">
  <p className="text-sm font-semibold text-stone-950">Contra el mes anterior</p>
  {model.comparison ? (
    <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <ComparisonMetric label="Ingresos" value={signedCurrency(model.comparison.incomeChange)} favorable={model.comparison.incomeChange >= 0} />
      <ComparisonMetric label="Gastos" value={signedCurrency(model.comparison.outflowsChange)} favorable={model.comparison.outflowsChange <= 0} />
      <ComparisonMetric label="Resultado" value={signedCurrency(model.comparison.resultChange)} favorable={model.comparison.resultChange >= 0} />
      <ComparisonMetric label="Tasa de ahorro" value={signedPercent(model.comparison.savingRateChange)} favorable={model.comparison.savingRateChange >= 0} />
    </div>
  ) : (
    <p className="mt-2 text-sm text-stone-600">Falta un mes comparable.</p>
  )}
</section>
```

Agregar helpers locales:

```ts
function signedCurrency(value: number) {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${currencyFormatter.format(Math.abs(value))}`;
}

function signedPercent(value: number) {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${percentFormatter.format(Math.abs(value))} pp`;
}
```

Quitar import, render y componente `LifestyleInflationPanel`, conservando `analyzeLifestyleInflation` en el dashboard para `analyzeIncomeIncrease`.

- [ ] **Step 4: Actualizar CHANGELOG**

Agregar en `Unreleased` que Revision retira el panel dedicado y conserva la comparacion compacta dentro de Evolucion mensual.

- [ ] **Step 5: Verificar GREEN y regresion completa**

Run: `npm run test:parser`.
Expected: todas las regresiones pasan.

- [ ] **Step 6: Revisar diff**

Run: `git diff --check` y revisar sólo los archivos de este plan, sin incluir cambios ajenos.

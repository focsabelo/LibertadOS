# Confirmar inversiones desde Notas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Permitir que una inversión real detectada en Notas se confirme únicamente con un destino válido y alimente la revisión mensual y la inversión estándar o personalizada correspondiente.

**Architecture:** Reutilizar category como identificador estable del destino y la persistencia atómica existente de notas/transacciones. Centralizar las opciones válidas en un módulo neutral para que Notas y los cálculos financieros compartan la regla; pasar las inversiones visibles del dashboard al módulo de Notas sin agregar tablas.

**Tech Stack:** Next.js, React, TypeScript, Tailwind CSS, Supabase y pruebas de regresión TypeScript.

## Global Constraints

- Los datos detectados no afectan el dashboard antes de confirmación explícita.
- Una inversión sin destino, intención, pensamiento o negación no se puede confirmar.
- El bot conserva su Historial mensual y no aparece como destino desde Notas.
- No se agregan dependencias ni migraciones de Supabase.
- Se conserva texto original, análisis detectado y reconfirmación segura.
- Las inversiones confirmadas usan el modelo de capital base más movimientos.
- No usar navegador ni localhost.

---

## File Structure

- Create: src/lib/investment-destinations.ts — contratos y validación neutral.
- Modify: src/lib/financial-notes/note-analysis.ts — regla de confirmación.
- Modify: src/components/financial-notes-module.tsx — contexto de destinos.
- Modify: src/components/financial-notes/detected-data-panel.tsx — selector y copy.
- Modify: src/components/libertad-dashboard.tsx — opciones visibles para Notas.
- Modify: src/lib/finance/calculations.ts — aportes de activos personalizados.
- Modify: src/components/libertad-dashboard/portfolio-panel.tsx — copy de capital base.
- Test: tests/parser-regression.ts y tests/navigation-modules-regression.ts.
- Modify: CHANGELOG.md.

### Task 1: Reglas compartidas de destino y confirmación

**Files:**
- Create: src/lib/investment-destinations.ts
- Modify: src/lib/financial-notes/note-analysis.ts
- Test: tests/parser-regression.ts

**Interfaces:**
- Produces: InvestmentDestinationOption, NOTE_STANDARD_INVESTMENT_DESTINATIONS e isNoteInvestmentDestination(value, availableIds?).
- Produces: isConfirmable(item, { investmentDestinationIds? }), compatible con llamadas existentes.

- [ ] **Step 1: Write the failing confirmation tests**

Agregar aserciones para que ETF USA sea confirmable, una inversión genérica quede bloqueada, intención y negación sigan bloqueadas, y un destino personalizado solo sea válido cuando se pasa entre los ids disponibles:

~~~ts
const etf = firstItem("Inverti USD 500 en ETF USA");
assertEqual(isConfirmable(etf), true, "ETF real", "confirmable");

const generic = firstItem("Inverti USD 500");
assertEqual(isConfirmable(generic), false, "Sin destino", "confirmable");

const custom = { ...generic, category: "custom-indexado" };
assertEqual(
  isConfirmable(custom, { investmentDestinationIds: ["custom-indexado"] }),
  true,
  "Destino personalizado",
  "confirmable",
);
~~~

- [ ] **Step 2: Run the focused regression and verify RED**

Run:

~~~powershell
npx tsc -p tsconfig.json --noEmit false --module commonjs --moduleResolution node --outDir .tmp/investment-notes-red
node .tmp/investment-notes-red/tests/parser-regression.js
~~~

Expected: FAIL porque ETF continúa fuera de los tipos confirmables y la función no acepta opciones.

- [ ] **Step 3: Add the neutral destination module and minimal rule**

Crear las seis opciones estándar, excluyendo bot, con values etf_usa, etf_europa, emergentes, oro, bitcoin y bienes_raices. Implementar:

~~~ts
export function isNoteInvestmentDestination(
  value: string,
  availableIds: readonly string[] = [],
) {
  return NOTE_STANDARD_INVESTMENT_DESTINATIONS.some(
    (destination) => destination.value === value,
  ) || availableIds.includes(value);
}
~~~

Ampliar isConfirmable para aceptar una inversión solo cuando sea real, positiva, no ignorada y tenga destino válido. No relajar gastos ni ingresos extra.

- [ ] **Step 4: Run the focused regression and verify GREEN**

Repetir Step 2. Expected: PASS.

- [ ] **Step 5: Commit Task 1**

~~~powershell
git add -- src/lib/investment-destinations.ts src/lib/financial-notes/note-analysis.ts tests/parser-regression.ts
git commit -m "feat: validate investment destinations in notes"
~~~

### Task 2: Atribuir aportes a inversiones personalizadas

**Files:**
- Modify: src/lib/finance/calculations.ts
- Test: tests/parser-regression.ts

**Interfaces:**
- Consumes: TargetPortfolioTransaction.category con id estándar o personalizado.
- Produces: movementAmount y currentAmount correctos en activos personalizados.

- [ ] **Step 1: Write the failing portfolio test**

Crear un activo custom-indexado con capital base 1000 y una transacción real de 500. Exigir movementAmount 500 y currentAmount 1500.

~~~ts
const analysis = analyzeTargetPortfolio(
  {
    ...DEFAULT_TARGET_PORTFOLIO_SETTINGS,
    customAssets: [
      { id: "custom-indexado", label: "Fondo indexado", targetPercent: 10, currentAmount: 1000 },
    ],
  },
  [{ type: "inversion", amount: 500, category: "custom-indexado", intent: "real" }],
);
const asset = analysis.assets.find((item) => item.assetClass === "custom-indexado");
assertEqual(asset?.movementAmount, 500, "Aporte custom", "movementAmount");
assertEqual(asset?.currentAmount, 1500, "Aporte custom", "currentAmount");
~~~

- [ ] **Step 2: Run and verify RED**

Compilar a .tmp/investment-custom-red y ejecutar parser-regression.js. Expected: FAIL porque movementAmount es cero.

- [ ] **Step 3: Implement custom aggregation**

Acumular solo transacciones de inversión reales, positivas y no ignoradas cuya category coincida exactamente con customAsset.id, convirtiendo a USD con transactionAmountForUsdAnalysis. Construir el activo con snapshotAmount igual al capital base, movementAmount acumulado y currentAmount como suma.

- [ ] **Step 4: Run and verify GREEN**

Repetir Step 2. Expected: PASS.

- [ ] **Step 5: Commit Task 2**

~~~powershell
git add -- src/lib/finance/calculations.ts tests/parser-regression.ts
git commit -m "feat: attribute contributions to custom investments"
~~~

### Task 3: Selector y confirmación contextual en Notas

**Files:**
- Modify: src/components/financial-notes-module.tsx
- Modify: src/components/financial-notes/detected-data-panel.tsx
- Modify: src/components/libertad-dashboard.tsx
- Modify: src/components/libertad-dashboard/portfolio-panel.tsx
- Test: tests/navigation-modules-regression.ts

**Interfaces:**
- Consumes: investmentDestinations derivadas de targetPortfolio.assets, excluyendo bot_especulacion.
- Produces: selector Destino y una única regla contextual para resumen, tarjeta y confirmación.

- [ ] **Step 1: Write the failing source regression**

Exigir que el panel contenga el label Destino, Elegí una inversión y Elegí dónde invertiste antes de confirmar. Exigir que dashboard filtre bot_especulacion y pase noteInvestmentDestinations a FinancialNotesModule.

- [ ] **Step 2: Run and verify RED**

~~~powershell
npx tsc -p tsconfig.json --noEmit false --module commonjs --moduleResolution node --outDir .tmp/investment-ui-red
node .tmp/investment-ui-red/tests/navigation-modules-regression.js
~~~

Expected: FAIL porque no existe el selector ni el cableado.

- [ ] **Step 3: Wire destinations**

En dashboard derivar con useMemo:

~~~ts
const noteInvestmentDestinations = useMemo(
  () =>
    targetPortfolio.assets
      .filter((asset) => asset.assetClass !== "bot_especulacion")
      .map((asset) => ({ value: asset.assetClass, label: asset.label })),
  [targetPortfolio.assets],
);
~~~

Pasarlas al módulo. Dentro de Notas, usar los mismos investmentDestinationIds en summarizeDetectedItems, confirmableCount, DetectedDataPanel y confirmDetectedItems.

- [ ] **Step 4: Render the selector and precise copy**

Para items de tipo inversion mostrar un select Destino con opción vacía Elegí una inversión. Mostrar Inversión en lugar de Fuera de Notas. Si solo falta el destino, mostrar Elegí dónde invertiste antes de confirmar; mantener el mensaje actual para otros tipos bloqueados.

- [ ] **Step 5: Clarify base amount**

Cambiar Valor actual por Capital base en los campos manuales estándar y personalizados y agregar una frase breve indicando que los aportes confirmados se suman al total. No cambiar fórmulas.

- [ ] **Step 6: Run UI and parser regressions and verify GREEN**

~~~powershell
npx tsc -p tsconfig.json --noEmit false --module commonjs --moduleResolution node --outDir .tmp/investment-ui-green
node .tmp/investment-ui-green/tests/navigation-modules-regression.js
node .tmp/investment-ui-green/tests/parser-regression.js
~~~

Expected: ambos terminan con código 0.

- [ ] **Step 7: Commit Task 3**

~~~powershell
git add -- src/components/financial-notes-module.tsx src/components/financial-notes/detected-data-panel.tsx src/components/libertad-dashboard.tsx src/components/libertad-dashboard/portfolio-panel.tsx tests/navigation-modules-regression.ts
git commit -m "feat: confirm investment destinations from notes"
~~~

### Task 4: Changelog and proportional verification

**Files:**
- Modify: CHANGELOG.md

- [ ] **Step 1: Update changelog**

Agregar bajo Unreleased:

~~~md
* Notas permite confirmar inversiones reales con un destino estándar o personalizado, bloquea aportes sin destino y los atribuye a la revisión mensual y a la inversión correspondiente sin duplicar el historial del bot.
~~~

- [ ] **Step 2: Run the complete relevant suite**

~~~powershell
npm run test:parser
~~~

Expected: exit 0 y limpieza final de .tmp/parser-tests.

- [ ] **Step 3: Run lint**

~~~powershell
npm run lint
~~~

Expected: exit 0 sin errores.

- [ ] **Step 4: Review task-owned changes**

~~~powershell
git diff --check
git status --short
git diff -- src/lib/investment-destinations.ts src/lib/financial-notes/note-analysis.ts src/lib/finance/calculations.ts src/components/financial-notes-module.tsx src/components/financial-notes/detected-data-panel.tsx src/components/libertad-dashboard.tsx src/components/libertad-dashboard/portfolio-panel.tsx tests/parser-regression.ts tests/navigation-modules-regression.ts CHANGELOG.md
~~~

Expected: sin secretos, errores de espacios ni archivos ajenos incluidos.

- [ ] **Step 5: Commit changelog only if checks pass**

~~~powershell
git add -- CHANGELOG.md
git commit -m "docs: record investment notes workflow"
~~~


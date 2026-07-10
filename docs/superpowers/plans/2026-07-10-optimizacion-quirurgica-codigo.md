# Optimización quirúrgica del código Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reducir el chunk dinámico compartido y aislar navegación/autosave sin cambiar lógica financiera ni UI.

**Architecture:** `lazy-sections.tsx` importará cada panel desde su archivo real. Dos hooks de cliente encapsularán navegación por hash y autosave; `LibertadDashboard` conservará el estado y los handlers de dominio.

**Tech Stack:** Next.js 16.2.9, React 19.2.4, TypeScript estricto, Supabase y ESLint 9.

## Global Constraints

- No cambiar fórmulas financieras, parser, esquema Supabase, RLS ni migraciones.
- No agregar dependencias.
- No abrir navegador ni ejecutar pruebas visuales.
- Preservar todos los cambios locales ajenos a este trabajo.
- Usar únicamente `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` en código cliente.

---

### Task 1: Regresión de estructura y configuración

**Files:**
- Create: `tests/code-optimization-regression.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: archivos fuente y configuración como texto.
- Produces: una regresión ejecutada por `npm run test:parser`.

- [ ] **Step 1: Escribir la prueba que describe la estructura final**

La prueba debe leer `lazy-sections.tsx`, `libertad-dashboard.tsx`, los dos hooks esperados, `eslint.config.mjs` y `next.config.ts`. Debe afirmar imports directos, delegación a hooks, ignore de worktrees, ausencia de `VITE_SUPABASE_*` y ausencia de los tres artefactos obsoletos.

- [ ] **Step 2: Incorporar la regresión al comando existente**

Agregar después de `navigation-modules-regression.js`:

```json
"&& node .tmp/parser-tests/tests/code-optimization-regression.js"
```

- [ ] **Step 3: Verificar RED**

Run: `npm run test:parser`

Expected: FAIL con `secondary panels should use direct dynamic imports` o una aserción equivalente, porque todavía existe el barrel compartido.

### Task 2: Fronteras dinámicas y limpieza de configuración

**Files:**
- Modify: `src/components/libertad-dashboard/lazy-sections.tsx`
- Delete: `src/components/libertad-dashboard/secondary-panels.ts`
- Modify: `eslint.config.mjs`
- Modify: `next.config.ts`
- Delete: `ersFacundoDesktopinversiones`
- Delete: `.tmp-libertad-visible-pass.png`

**Interfaces:**
- Consumes: exports actuales de cada panel.
- Produces: los mismos exports públicos de `lazy-sections.tsx`, con chunks separados.

- [ ] **Step 1: Sustituir cada import al barrel por el archivo propietario**

Ejemplos exactos:

```tsx
export const TargetPortfolioPanel = dynamic(() =>
  import("@/components/libertad-dashboard/portfolio-panel").then(
    (module) => module.TargetPortfolioPanel,
  ),
  { loading: SectionLoading },
);
```

```tsx
export const WeeklyExecutionPanel = dynamic(() =>
  import("@/components/libertad-dashboard/weekly-roadmap-panel").then(
    (module) => module.WeeklyExecutionPanel,
  ),
  { loading: SectionLoading },
);
```

- [ ] **Step 2: Corregir ignores y variables públicas**

Agregar `".worktrees/**"` a `globalIgnores`. Eliminar el bloque `env` de `next.config.ts`; Next.js inyecta automáticamente referencias estáticas `process.env.NEXT_PUBLIC_*`.

- [ ] **Step 3: Eliminar artefactos sin consumidores**

Eliminar el barrel, la captura temporal y el archivo de salida de terminal.

- [ ] **Step 4: Ejecutar la regresión**

Run: `npm run test:parser`

Expected: todavía FAIL porque los hooks de Task 3 aún no existen, pero las aserciones de imports/configuración ya no deben fallar.

### Task 3: Hooks de navegación y autosave

**Files:**
- Create: `src/components/libertad-dashboard/use-dashboard-section-navigation.ts`
- Create: `src/components/libertad-dashboard/use-dashboard-autosave.ts`
- Modify: `src/components/libertad-dashboard.tsx`

**Interfaces:**
- Consumes: `modules`, tipos financieros, cliente Supabase y funciones de persistencia existentes.
- Produces: `useDashboardSectionNavigation(): { activeSection; selectSection }` y `useDashboardAutosave(props): { saveStatus; saveError; setSaveStatus; setSaveError }`.

- [ ] **Step 1: Extraer navegación manteniendo alias históricos**

El hook debe registrar y limpiar `hashchange` y `popstate`, ejecutar una sincronización inicial con `queueMicrotask`, reemplazar hashes históricos y usar `pushState` al seleccionar.

- [ ] **Step 2: Extraer los tres autosaves**

El hook debe conservar debounce de 450 ms y llamadas a:

```ts
saveDashboardSettings(supabase, userId, {
  inputs,
  wealthAssets,
  ownedBusinesses,
  roadmapSimulatedContribution,
  onboardingSeen,
});
saveTargetPortfolio(supabase, userId, portfolioSettings);
saveBotOpera24hsInvestment(supabase, userId, botOperaInvestment);
```

Debe rearmar las guardas cuando `hasLoaded` sea falso.

- [ ] **Step 3: Conectar los hooks en `LibertadDashboard`**

Eliminar estado, refs, efectos, imports y `selectSection` duplicados. Conservar los setters de estado de guardado retornados por el hook para `toggleWeeklyExecutionItem` y reseteos de autenticación.

- [ ] **Step 4: Verificar GREEN**

Run: `npm run test:parser`

Expected: PASS de toda la suite, incluida `code-optimization-regression`.

### Task 4: Documentación y verificación final

**Files:**
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: comportamiento final verificado.
- Produces: registro de la optimización y evidencia de calidad.

- [ ] **Step 1: Actualizar changelog**

Documentar división de chunks, extracción de controladores y saneamiento de lint/configuración sin prometer cambios visuales.

- [ ] **Step 2: Ejecutar controles completos**

Run:

```powershell
npm run lint
npm run test:parser
npm run build
```

Expected: los tres comandos terminan con exit code 0.

- [ ] **Step 3: Comparar chunks**

Listar `.next/static/chunks/*.js` por tamaño y revisar `react-loadable-manifest.json`. Expected: ya no existe una única entrada dinámica de aproximadamente 509 KB producida por `secondary-panels.ts`.

- [ ] **Step 4: Revisar cambios propios**

Usar `git diff --` con la lista exacta de archivos del plan y `git status --short`. Confirmar que no se editaron fórmulas, parser, migraciones ni secretos.


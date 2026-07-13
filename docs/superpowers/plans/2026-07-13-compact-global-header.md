# Compact Global Header Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the tall global header with a compact responsive bar whose `Avanzado` menu preserves access to every secondary section.

**Architecture:** Keep navigation data and hash routing unchanged. Build two local navigation groups in `libertad-dashboard.tsx`, add a small controlled disclosure menu for advanced destinations, and protect its structure with the existing source-level navigation regression test.

**Tech Stack:** Next.js 16.2.9, React 19.2.4, TypeScript, Tailwind CSS 4, Node regression tests.

## Global Constraints

- The visible disclosure label must be `Avanzado`.
- Keep direct access to Dashboard, Vida, Notas, Revision, and Margen.
- Group Configuracion, Politica, Inversiones, Negocios propios, Libertad, and Roadmap under `Avanzado`.
- Preserve sync status, persistent errors, `Salir`, hash navigation, focus visibility, and keyboard access.
- Do not add dependencies or change financial formulas, persistence, routes, or user data.
- Do not use a browser preview; verify from source and terminal checks.

---

### Task 1: Protect the compact navigation contract

**Files:**
- Modify: `tests/navigation-modules-regression.ts`

**Interfaces:**
- Consumes: `dashboardSource`, `primaryModuleIds`, `secondaryModuleIds`, and existing source-level `assert` helper.
- Produces: regression coverage for compact copy, menu semantics, menu membership, and removal of the long header title.

- [ ] **Step 1: Write the failing assertions**

Append these assertions after the current primary-navigation assertion:

```ts
assert(
  dashboardSource.includes("mainNavigationModules") &&
    dashboardSource.includes("advancedNavigationModules") &&
    dashboardSource.includes('module.id !== "configuracion"') &&
    dashboardSource.includes('module.id === "configuracion"'),
  "compact navigation should keep Configuracion inside the advanced group",
);

assert(
  dashboardSource.includes('aria-expanded={advancedMenuOpen}') &&
    dashboardSource.includes('aria-controls="advanced-navigation-menu"') &&
    dashboardSource.includes('id="advanced-navigation-menu"') &&
    dashboardSource.includes("Avanzado"),
  "advanced navigation should use an accessible disclosure labelled Avanzado",
);

assert(
  dashboardSource.includes('event.key === "Escape"') &&
    dashboardSource.includes("advancedMenuRef.current?.contains") &&
    dashboardSource.includes("setAdvancedMenuOpen(false)"),
  "advanced navigation should close with Escape and outside interaction",
);

assert(
  !dashboardSource.includes("Sistema personal de libertad financiera"),
  "compact header should remove the long permanent title",
);
```

- [ ] **Step 2: Compile and run the focused test to verify failure**

Run:

```powershell
Remove-Item -Recurse -Force '.tmp\compact-header-tests' -ErrorAction SilentlyContinue
npx tsc -p tsconfig.json --noEmit false --module commonjs --moduleResolution node --outDir .tmp/compact-header-tests
node .tmp/compact-header-tests/tests/navigation-modules-regression.js
```

Expected: compilation succeeds and the test fails with `compact navigation should keep Configuracion inside the advanced group`.

### Task 2: Implement the compact accessible header

**Files:**
- Modify: `src/components/libertad-dashboard.tsx:120-150`
- Modify: `src/components/libertad-dashboard.tsx:240-285`
- Modify: `src/components/libertad-dashboard.tsx:1318-1404`

**Interfaces:**
- Consumes: `primaryModules`, `secondaryModules`, `activeSection`, `selectSection`, `saveStatusLabel`, `SyncStatusPill`, and `handleSignOut`.
- Produces: `mainNavigationModules`, `advancedNavigationModules`, and an accessible controlled menu identified by `advanced-navigation-menu`.

- [ ] **Step 1: Define stable navigation groups outside the component**

Add after the existing top-level helpers:

```ts
const mainNavigationModules = primaryModules.filter(
  (module) => module.id !== "configuracion",
);
const advancedNavigationModules = [
  ...primaryModules.filter((module) => module.id === "configuracion"),
  ...secondaryModules,
];
```

- [ ] **Step 2: Add menu state, refs, and close behavior**

Inside `LibertadDashboard`, next to the other UI state and navigation hook, add:

```ts
const [advancedMenuOpen, setAdvancedMenuOpen] = useState(false);
const advancedMenuRef = useRef<HTMLDivElement>(null);
const advancedMenuButtonRef = useRef<HTMLButtonElement>(null);
const isAdvancedSection = advancedNavigationModules.some(
  (module) => module.id === activeSection,
);
```

Add an effect after the navigation hook setup:

```ts
useEffect(() => {
  if (!advancedMenuOpen) {
    return;
  }

  function closeOnOutsidePointer(event: PointerEvent) {
    if (
      event.target instanceof Node &&
      !advancedMenuRef.current?.contains(event.target)
    ) {
      setAdvancedMenuOpen(false);
    }
  }

  function closeOnEscape(event: KeyboardEvent) {
    if (event.key === "Escape") {
      setAdvancedMenuOpen(false);
      advancedMenuButtonRef.current?.focus();
    }
  }

  document.addEventListener("pointerdown", closeOnOutsidePointer);
  document.addEventListener("keydown", closeOnEscape);

  return () => {
    document.removeEventListener("pointerdown", closeOnOutsidePointer);
    document.removeEventListener("keydown", closeOnEscape);
  };
}, [advancedMenuOpen]);
```

- [ ] **Step 3: Replace only the header JSX**

Replace the current header with a compact `flex-col lg:flex-row` bar that:

```tsx
<header className="relative max-w-[calc(100vw-2rem)] rounded-lg border border-stone-900 bg-stone-950 px-4 py-2.5 text-white shadow-sm sm:max-w-none sm:px-5">
  <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:gap-5">
    <div className="flex min-w-0 items-center gap-3">
      <h1 className="shrink-0 text-base font-semibold tracking-tight text-white">
        Libertad OS
      </h1>
      <div className="ml-auto flex items-center gap-2 lg:hidden">
        <SyncStatusPill
          label={saveStatusLabel(saveStatus)}
          tone={saveStatus === "error" ? "red" : "green"}
        />
        <button
          className="min-h-10 rounded-md border border-white/15 bg-white/[0.06] px-3 text-xs font-semibold text-stone-200 transition-colors hover:border-white/30 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
          type="button"
          onClick={handleSignOut}
        >
          Salir
        </button>
      </div>
    </div>

    <div className="flex min-w-0 items-center gap-3 lg:flex-1">
      <nav className="libertad-scroll flex min-w-0 flex-1 gap-3 overflow-x-auto" aria-label="Secciones principales">
        {mainNavigationModules.map((module) => (
          <button
            key={module.id}
            aria-pressed={activeSection === module.id}
            className={`shrink-0 border-b-2 px-0.5 py-2 text-sm font-semibold transition-colors focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 ${
              activeSection === module.id
                ? "border-emerald-300 text-white"
                : "border-transparent text-stone-300 hover:text-white"
            }`}
            type="button"
            onClick={() => selectSection(module.id)}
          >
            {module.label}
          </button>
        ))}
      </nav>

      <div className="relative shrink-0" ref={advancedMenuRef}>
        <button
          ref={advancedMenuButtonRef}
          aria-controls="advanced-navigation-menu"
          aria-expanded={advancedMenuOpen}
          aria-pressed={isAdvancedSection}
          className={`min-h-10 rounded-md border px-3 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 ${
            isAdvancedSection
              ? "border-emerald-300/60 bg-emerald-300/10 text-emerald-100"
              : "border-white/15 bg-white/[0.06] text-stone-200 hover:border-white/30 hover:bg-white/10"
          }`}
          type="button"
          onClick={() => setAdvancedMenuOpen((open) => !open)}
        >
          Avanzado
        </button>
        {advancedMenuOpen ? (
          <div id="advanced-navigation-menu" className="absolute right-0 top-full z-20 mt-2 w-56 rounded-md border border-stone-700 bg-stone-900 p-1.5 shadow-lg">
            {advancedNavigationModules.map((module) => (
              <button
                key={module.id}
                aria-pressed={activeSection === module.id}
                className={`grid min-h-11 w-full rounded-sm px-3 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-emerald-300 ${
                  activeSection === module.id
                    ? "bg-white/10 text-white"
                    : "text-stone-200 hover:bg-white/[0.06]"
                }`}
                type="button"
                onClick={() => {
                  selectSection(module.id);
                  setAdvancedMenuOpen(false);
                }}
              >
                <span className="text-sm font-semibold">{module.label}</span>
                <span className="text-xs leading-5 text-stone-400">
                  {module.description}
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>

    <div className="hidden shrink-0 items-center gap-2 lg:flex">
      <SyncStatusPill
        label={saveStatusLabel(saveStatus)}
        tone={saveStatus === "error" ? "red" : "green"}
      />
      {dataLoading ? <SyncStatusPill label="Cargando datos" tone="neutral" /> : null}
      <button
        className="min-h-10 rounded-md border border-white/15 bg-white/[0.06] px-3 text-xs font-semibold text-stone-200 transition-colors hover:border-white/30 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
        type="button"
        onClick={handleSignOut}
      >
        Salir
      </button>
    </div>
  </div>
  {loadError || saveError ? (
    <p
      aria-live="polite"
      className="mt-2 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-950"
    >
      {loadError || saveError}
    </p>
  ) : null}
</header>
```

Keep the error row outside the desktop/mobile duplicate action groups so it renders exactly once.

- [ ] **Step 4: Run the focused regression test**

Run the same compile and Node commands from Task 1.

Expected: `navigation-modules-regression.js` exits with code 0.

- [ ] **Step 5: Run focused lint**

Run:

```powershell
npx eslint src/components/libertad-dashboard.tsx tests/navigation-modules-regression.ts
```

Expected: exit code 0 with no errors.

### Task 3: Record and verify the user-facing change

**Files:**
- Modify: `CHANGELOG.md:3`

**Interfaces:**
- Consumes: the implemented header behavior.
- Produces: one concise Unreleased entry documenting the visible navigation change.

- [ ] **Step 1: Add the changelog entry**

Add as the first bullet under `## Unreleased`:

```markdown
* El encabezado global reduce su altura, mantiene accesos principales visibles y agrupa Configuracion y las herramientas secundarias en un menu accesible llamado Avanzado.
```

- [ ] **Step 2: Review only scoped changes**

Run:

```powershell
git diff --check -- src/components/libertad-dashboard.tsx tests/navigation-modules-regression.ts CHANGELOG.md
git diff -- src/components/libertad-dashboard.tsx tests/navigation-modules-regression.ts CHANGELOG.md
git status --short
```

Expected: no whitespace errors; only the header, navigation regression, and changelog are part of the implementation diff. Existing unrelated worktree changes remain untouched and unstaged.

- [ ] **Step 3: Commit the scoped implementation only if all checks pass**

```powershell
git add -- src/components/libertad-dashboard.tsx tests/navigation-modules-regression.ts CHANGELOG.md
git commit -m "feat: compact global navigation"
```

Expected: one commit containing exactly the three implementation files.

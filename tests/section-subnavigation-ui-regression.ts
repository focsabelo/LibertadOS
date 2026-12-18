import { existsSync, readFileSync } from "node:fs";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const navigationPath =
  "src/components/libertad-dashboard/section-subnavigation.tsx";
const hookPath =
  "src/components/libertad-dashboard/use-section-subnavigation.ts";

assert(existsSync(navigationPath), "shared subsection navigation should exist");
assert(existsSync(hookPath), "subsection hash navigation should exist");

const dashboardSource = readFileSync(
  "src/components/libertad-dashboard.tsx",
  "utf8",
);
const navigationSource = readFileSync(navigationPath, "utf8");
const hookSource = readFileSync(hookPath, "utf8");
const dashboardNavigationSource = readFileSync(
  "src/components/libertad-dashboard/use-dashboard-section-navigation.ts",
  "utf8",
);

assert(
  navigationSource.includes("SectionSubnavigation") &&
    navigationSource.includes('aria-pressed={activeItem === item.id}') &&
    navigationSource.includes("bg-stone-300"),
  "subsection navigation should expose an active tab and visual separator",
);
assert(
  dashboardSource.includes('label="Política"') &&
    dashboardSource.includes('label="Libertad"') &&
    dashboardSource.includes('label="Revisión"') &&
    dashboardSource.includes('label="Configuración"'),
  "every long dashboard section should use the shared navigation panel",
);
assert(
  dashboardSource.includes('policySubsection === "reglas"') &&
    dashboardSource.includes('freedomSubsection === "objetivo"') &&
    dashboardSource.includes('reviewSubsection === "movimientos"') &&
    dashboardSource.includes('settingsSubsection === "gastos"'),
  "long sections should render one focused subsection at a time",
);
assert(
  dashboardSource.includes('const REVIEW_DESTINATION_IDS = ["mes", "movimientos", "cierre"] as const;') &&
    dashboardSource.includes('activeItem={reviewSubsection === "movimientos" ? "movimientos" : "mes"}') &&
    dashboardSource.includes('reviewSubsection === "cierre"') &&
    dashboardSource.includes("closureHistoryRef.current?.focus()"),
  "old #revision-cierre links should open and focus the history inside the Mes tab",
);
assert(
  hookSource.includes("window.history.pushState") &&
    hookSource.includes('window.addEventListener("popstate"') &&
    dashboardNavigationSource.includes(
      'aliasedSection.startsWith(`${module.id}-`)',
    ) &&
    dashboardNavigationSource.includes('semana: "revision"') &&
    dashboardNavigationSource.includes('"revision-semana": "revision"') &&
    dashboardNavigationSource.includes('margen: "revision"') &&
    dashboardNavigationSource.includes('"revision-margen": "revision"') &&
    dashboardNavigationSource.includes('aumentos: "politica"') &&
    dashboardNavigationSource.includes('"politica-aumentos": "politica"'),
  "subsection URLs and browser history should remain navigable and redirect removed Semana, Margen, and Aumentos links",
);

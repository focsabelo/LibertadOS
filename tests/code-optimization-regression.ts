import { existsSync, readFileSync } from "node:fs";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function readSource(path: string) {
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}

const lazySectionsSource = readSource(
  "src/components/libertad-dashboard/lazy-sections.tsx",
);
const dashboardSource = readSource("src/components/libertad-dashboard.tsx");
const sectionNavigationSource = readSource(
  "src/components/libertad-dashboard/use-dashboard-section-navigation.ts",
);
const autosaveSource = readSource(
  "src/components/libertad-dashboard/use-dashboard-autosave.ts",
);
const eslintSource = readSource("eslint.config.mjs");
const nextConfigSource = readSource("next.config.ts");

const directPanelModules = [
  "financial-health-panels",
  "fire-levers-panel",
  "fixed-monthly-expenses-panel",
  "income-increase-panel",
  "investment-policy-panel",
  "monthly-financial-closure-panel",
  "monthly-review-panel",
  "owned-businesses-panel",
  "portfolio-panel",
  "wealth-assets-panel",
  "weekly-roadmap-panel",
];

assert(
  !lazySectionsSource.includes("secondary-panels") &&
    directPanelModules.every((moduleName) =>
      lazySectionsSource.includes(
        `import("@/components/libertad-dashboard/${moduleName}")`,
      ),
    ),
  "secondary panels should use direct dynamic imports",
);
assert(
  !existsSync("src/components/libertad-dashboard/secondary-panels.ts"),
  "obsolete secondary panel barrel should be removed",
);

assert(
  dashboardSource.includes("useDashboardSectionNavigation") &&
    sectionNavigationSource.includes(
      "export function useDashboardSectionNavigation",
    ) &&
    !dashboardSource.includes('window.addEventListener("hashchange"'),
  "dashboard section navigation should live in its own hook",
);
assert(
  dashboardSource.includes("useDashboardAutosave") &&
    autosaveSource.includes("export function useDashboardAutosave") &&
    autosaveSource.includes("saveDashboardSettings") &&
    autosaveSource.includes("saveTargetPortfolio") &&
    autosaveSource.includes("saveBotOpera24hsInvestment") &&
    !dashboardSource.includes("skipInitialDashboardSaveRef"),
  "dashboard autosave should live in its own hook",
);

assert(
  eslintSource.includes('".worktrees/**"'),
  "eslint should ignore linked worktree contents",
);
assert(
  !nextConfigSource.includes("VITE_SUPABASE_URL") &&
    !nextConfigSource.includes("VITE_SUPABASE_ANON_KEY"),
  "client configuration should use only NEXT_PUBLIC Supabase variables",
);

assert(
  !existsSync("ersFacundoDesktopinversiones") &&
    !existsSync(".tmp-libertad-visible-pass.png"),
  "tracked development artifacts should be removed",
);

console.log("Code optimization regression tests passed");

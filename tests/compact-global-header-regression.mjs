import { readFileSync } from "node:fs";

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

const dashboardSource = readFileSync(
  "src/components/libertad-dashboard.tsx",
  "utf8",
);

assert(
  dashboardSource.includes("mainNavigationModules") &&
    dashboardSource.includes("advancedNavigationModules") &&
    dashboardSource.includes('module.id !== "configuracion"') &&
    dashboardSource.includes('module.id === "configuracion"') &&
    dashboardSource.includes("...secondaryModules"),
  "compact navigation should keep Configuracion and secondary modules inside the advanced group",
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
    dashboardSource.includes("advancedMenuButtonRef.current?.focus()") &&
    dashboardSource.includes("setAdvancedMenuOpen(false)"),
  "advanced navigation should close with Escape and outside interaction",
);

assert(
  dashboardSource.includes("mainNavigationModules.map") &&
    dashboardSource.includes("advancedNavigationModules.map") &&
    dashboardSource.includes("isAdvancedSection"),
  "compact navigation should preserve active states in both navigation groups",
);

assert(
  !dashboardSource.includes("Sistema personal de libertad financiera"),
  "compact header should remove the long permanent title",
);

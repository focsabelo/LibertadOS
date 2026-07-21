import { existsSync, readFileSync } from "node:fs";
import { primaryModules } from "../src/components/libertad-dashboard/types";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

const panelPath = "src/components/libertad-dashboard/life-wheel-panel.tsx";

assert(existsSync(panelPath), "the life wheel panel should exist");

const panelSource = readFileSync(panelPath, "utf8");
const dashboardSource = readFileSync("src/components/libertad-dashboard.tsx", "utf8");
const vidaModule = primaryModules.find((module) => module.id === "vida");

assert(vidaModule?.label === "Vida", "primary navigation should expose Vida");
assert(vidaModule?.description === "Rueda y metas", "Vida should explain its scope");
assert(
  dashboardSource.includes('activeSection === "vida"') &&
    dashboardSource.includes("LifeWheelPanel"),
  "the dashboard should render the life wheel section",
);
assert(panelSource.includes("Configura tu rueda"), "first use should require setup");
assert(panelSource.includes("Activar rueda"), "setup should have an explicit activation");
assert(panelSource.includes('role="img"'), "the wheel summary should be accessible");
assert(panelSource.includes("Metas activas"), "the section should expose active goals");
assert(panelSource.includes("Crear meta"), "the section should allow creating goals");
assert(
  !panelSource.includes("Sin evaluar"),
  "an active or setup wheel should never invent an unrated status",
);
assert(
  !panelSource.includes("Sin cambios") &&
    panelSource.includes('if (state === "idle")') &&
    panelSource.includes("return null"),
  "the life wheel should stay visually quiet when there is no save activity",
);

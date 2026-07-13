import { existsSync, readFileSync } from "node:fs";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const panelPath =
  "src/components/libertad-dashboard/annual-goals-panel.tsx";

assert(existsSync(panelPath), "the annual goals panel should exist");

const panelSource = readFileSync(panelPath, "utf8");
const lifeWheelSource = readFileSync(
  "src/components/libertad-dashboard/life-wheel-panel.tsx",
  "utf8",
);

assert(panelSource.includes("Metas 2026"), "the annual block should name its year");
assert(panelSource.includes("En proceso"), "annual goals should expose in-progress state");
assert(panelSource.includes("Cumplida"), "annual goals should expose completed state");
assert(panelSource.includes("progressCurrent"), "numeric goal progress should be editable");
assert(
  lifeWheelSource.includes("AnnualGoalsPanel") &&
    lifeWheelSource.indexOf("AnnualGoalsPanel") < lifeWheelSource.indexOf("Visión por área"),
  "annual goals should render before area visions",
);
assert(
  !panelSource.includes("saveDashboardSettings") &&
    !panelSource.includes("investedCapital"),
  "annual progress must stay separate from financial calculations",
);

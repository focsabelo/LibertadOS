import { readFileSync } from "node:fs";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

const portfolioSource = readFileSync(
  "src/components/libertad-dashboard/portfolio-panel.tsx",
  "utf8",
);
const lifeSource = readFileSync(
  "src/components/libertad-dashboard/life-wheel-panel.tsx",
  "utf8",
);
const businessSource = readFileSync(
  "src/components/libertad-dashboard/owned-businesses-panel.tsx",
  "utf8",
);

assert(
  portfolioSource.includes("botDetailsOpen") &&
    portfolioSource.includes('aria-controls="bot-operational-details"') &&
    portfolioSource.includes('id="bot-operational-details"'),
  "Inversiones should keep a compact bot summary and disclose its operational detail on demand",
);

assert(
  lifeSource.includes("area={selectedArea}") &&
    !lifeSource.includes("area={area}"),
  "Vida should render only the selected life-area editor instead of every editor at once",
);

assert(
  lifeSource.includes('aria-label="Área a cuidar"') &&
    lifeSource.includes("onAreaChange") &&
    lifeSource.includes("value={areaKey(area)}"),
  "Vida should allow changing the selected area directly from its editor",
);

assert(
  lifeSource.includes("Estado actual") &&
    lifeSource.includes('aria-labelledby={`life-area-status-${area.area}`}'),
  "Vida should align the area, current status, and vision under equivalent column labels",
);

assert(
  businessSource.includes("expandedBusinessId") &&
    businessSource.includes("aria-expanded={expanded}") &&
    businessSource.includes("business-details-${business.id}"),
  "Negocios propios should expose one expandable operational card per business",
);

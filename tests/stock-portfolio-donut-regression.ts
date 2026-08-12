import { buildStockPortfolioDonutModel } from "../src/components/libertad-dashboard/stock-portfolio-donut-model";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function assertClose(actual: number, expected: number, message: string) {
  if (Math.abs(actual - expected) > 0.001) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
}

const model = buildStockPortfolioDonutModel([
  { id: "a", ticker: "A", name: "Activo A", currentValue: 80 },
  { id: "b", ticker: "B", name: "Activo B", currentValue: 70 },
  { id: "c", ticker: "C", name: "Activo C", currentValue: 60 },
  { id: "d", ticker: "D", name: "Activo D", currentValue: 50 },
  { id: "e", ticker: "E", name: "Activo E", currentValue: 40 },
  { id: "f", ticker: "F", name: "Activo F", currentValue: 30 },
  { id: "g", ticker: "G", name: "Activo G", currentValue: 10 },
  { id: "h", ticker: "H", name: "Activo H", currentValue: 5 },
]);

assert(model.hasData, "positive position values should enable the donut");
assert(model.totalValue === 345, "the donut should reconcile current portfolio value");
assert(
  model.points.map((point) => point.label).join(",") ===
    "A,B,C,D,E,F,Otros",
  "the donut should keep the six largest positions and group the remainder",
);
assert(
  model.points[6]?.amount === 15,
  "the remainder slice should contain every smaller position",
);
assertClose(
  model.points[0]?.sharePercent ?? 0,
  23.188406,
  "each slice should expose its share of current portfolio value",
);

const normalized = buildStockPortfolioDonutModel([
  { id: "valid", ticker: "VT", name: "Vanguard", currentValue: 100 },
  { id: "negative", ticker: "NEG", name: "Negative", currentValue: -20 },
  { id: "invalid", ticker: "NAN", name: "Invalid", currentValue: Number.NaN },
]);

assert(
  normalized.totalValue === 100 &&
    normalized.points.length === 1 &&
    normalized.points[0]?.label === "VT",
  "invalid and negative position values should not create donut slices",
);

const empty = buildStockPortfolioDonutModel([]);

assert(
  empty.hasData === false && empty.totalValue === 0 && empty.points.length === 0,
  "an empty portfolio should produce an explicit empty chart model",
);

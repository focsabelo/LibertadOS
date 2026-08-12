import {
  analyzeStockPortfolio,
  normalizeStockPosition,
  validateStockPosition,
  type StockPosition,
} from "../src/lib/stock-portfolio";
import {
  stockPositionFromRow,
  stockPositionToRow,
} from "../src/lib/stock-portfolio-persistence";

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

const positions: StockPosition[] = [
  {
    id: "vt",
    ticker: "VT",
    name: "Vanguard Total World",
    assetType: "etf",
    region: "estados_unidos",
    quantity: 10,
    averagePrice: 100,
    currentPrice: 120,
    currency: "USD",
  },
  {
    id: "eem",
    ticker: "EEM",
    name: "iShares MSCI Emerging Markets",
    assetType: "etf",
    region: "emergentes",
    quantity: 5,
    averagePrice: 50,
    currentPrice: 45,
    currency: "USD",
  },
];

const analysis = analyzeStockPortfolio(positions);

assertClose(analysis.investedCost, 1_250, "cost basis adds every position");
assertClose(analysis.currentValue, 1_425, "current value uses quantity and current price");
assertClose(analysis.totalGain, 175, "gain reconciles current value and cost");
assertClose(analysis.returnPercent, 14, "portfolio return uses the total cost basis");
assert(
  analysis.positions[0]?.ticker === "VT" &&
    analysis.positions[0]?.gain === 200 &&
    analysis.positions[0]?.returnPercent === 20,
  "each position exposes its own gain and return",
);
assertClose(
  analysis.regionAllocation[0]?.percent ?? 0,
  84.210526,
  "region allocation uses current market value",
);
assert(
  analysis.regionAllocation.map((item) => item.region).join(",") ===
    "estados_unidos,emergentes",
  "region allocation is ordered by current market value",
);

const normalized = normalizeStockPosition({
  id: "  position-1 ",
  ticker: " vwce ",
  name: "  Vanguard FTSE All-World  ",
  asset_type: "unknown",
  region: "europa",
  quantity: "3.5",
  average_price: "105.25",
  current_price: "-4",
  currency: "EUR",
});

assert(normalized.id === "position-1", "normalization trims ids");
assert(normalized.ticker === "VWCE", "normalization standardizes tickers");
assert(
  normalized.name === "Vanguard FTSE All-World",
  "normalization trims position names",
);
assert(normalized.assetType === "etf", "unknown asset types fall back to ETF");
assert(normalized.region === "europa", "known regions are preserved");
assertClose(normalized.quantity, 3.5, "numeric strings are accepted");
assertClose(normalized.averagePrice, 105.25, "average price is normalized");
assert(normalized.currentPrice === 0, "negative prices are clamped to zero");
assert(normalized.currency === "USD", "the first version stays USD-only");

const empty = analyzeStockPortfolio([]);

assert(
  empty.positions.length === 0 &&
    empty.currentValue === 0 &&
    empty.investedCost === 0 &&
    empty.returnPercent === 0,
  "an empty portfolio produces a stable empty analysis",
);

const persistedPosition = stockPositionFromRow({
  id: "position-vwce",
  ticker: "vwce",
  name: "Vanguard FTSE All-World",
  asset_type: "etf",
  region: "europa",
  quantity: "4.25",
  average_price: "112.50",
  current_price: "117.80",
  currency: "USD",
});

assert(
  persistedPosition.ticker === "VWCE" &&
    persistedPosition.quantity === 4.25 &&
    persistedPosition.currentPrice === 117.8,
  "persisted numeric rows are restored as normalized positions",
);

const persistedRow = stockPositionToRow(
  "user-1",
  normalizeStockPosition({
    id: "position-vwce",
    ticker: "VWCE",
    name: "Vanguard FTSE All-World",
    assetType: "etf",
    region: "europa",
    quantity: 4.25,
    averagePrice: 112.5,
    currentPrice: 117.8,
  }),
);

assert(
  persistedRow.user_id === "user-1" &&
    persistedRow.asset_type === "etf" &&
    persistedRow.average_price === 112.5 &&
    persistedRow.current_price === 117.8,
  "position rows preserve ownership and database field names",
);

const invalidPositionErrors = validateStockPosition(
  normalizeStockPosition({
    id: "draft",
    ticker: " ",
    name: "",
    assetType: "etf",
    region: "otros",
    quantity: 0,
    averagePrice: 100,
    currentPrice: 0,
  }),
);

assert(
  invalidPositionErrors.ticker === "Ingresa el ticker." &&
    invalidPositionErrors.name === "Ingresa el nombre." &&
    invalidPositionErrors.quantity === "La cantidad debe ser mayor que cero." &&
    invalidPositionErrors.currentPrice ===
      "El precio actual debe ser mayor que cero.",
  "validation blocks incomplete positions before persistence",
);
assert(
  Object.keys(validateStockPosition(positions[0])).length === 0,
  "a complete position passes validation",
);

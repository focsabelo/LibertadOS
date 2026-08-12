export const STOCK_POSITION_REGIONS = [
  "estados_unidos",
  "europa",
  "emergentes",
  "otros",
] as const;

export const STOCK_POSITION_ASSET_TYPES = ["etf", "accion"] as const;

export type StockPositionRegion = (typeof STOCK_POSITION_REGIONS)[number];
export type StockPositionAssetType =
  (typeof STOCK_POSITION_ASSET_TYPES)[number];

export type StockPosition = {
  id: string;
  ticker: string;
  name: string;
  assetType: StockPositionAssetType;
  region: StockPositionRegion;
  quantity: number;
  averagePrice: number;
  currentPrice: number;
  currency: "USD";
};

export type StockPositionAnalysis = StockPosition & {
  investedCost: number;
  currentValue: number;
  gain: number;
  returnPercent: number;
  allocationPercent: number;
};

export type StockRegionAllocation = {
  region: StockPositionRegion;
  currentValue: number;
  percent: number;
};

export type StockPortfolioAnalysis = {
  positions: StockPositionAnalysis[];
  investedCost: number;
  currentValue: number;
  totalGain: number;
  returnPercent: number;
  regionAllocation: StockRegionAllocation[];
};

export type StockPositionValidationErrors = Partial<
  Record<"ticker" | "name" | "quantity" | "averagePrice" | "currentPrice", string>
>;

type StockPositionInput = {
  id?: unknown;
  ticker?: unknown;
  name?: unknown;
  assetType?: unknown;
  asset_type?: unknown;
  region?: unknown;
  quantity?: unknown;
  averagePrice?: unknown;
  average_price?: unknown;
  currentPrice?: unknown;
  current_price?: unknown;
  currency?: unknown;
  [key: string]: unknown;
};

function nonNegativeNumber(value: unknown) {
  const numericValue =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : 0;

  return Number.isFinite(numericValue) ? Math.max(0, numericValue) : 0;
}

function isAssetType(value: unknown): value is StockPositionAssetType {
  return STOCK_POSITION_ASSET_TYPES.includes(
    value as StockPositionAssetType,
  );
}

function isRegion(value: unknown): value is StockPositionRegion {
  return STOCK_POSITION_REGIONS.includes(value as StockPositionRegion);
}

export function normalizeStockPosition(input: StockPositionInput): StockPosition {
  const assetType = input.assetType ?? input.asset_type;

  return {
    id: typeof input.id === "string" ? input.id.trim() : "",
    ticker:
      typeof input.ticker === "string" ? input.ticker.trim().toUpperCase() : "",
    name: typeof input.name === "string" ? input.name.trim() : "",
    assetType: isAssetType(assetType) ? assetType : "etf",
    region: isRegion(input.region) ? input.region : "otros",
    quantity: nonNegativeNumber(input.quantity),
    averagePrice: nonNegativeNumber(
      input.averagePrice ?? input.average_price,
    ),
    currentPrice: nonNegativeNumber(
      input.currentPrice ?? input.current_price,
    ),
    currency: "USD",
  };
}

export function validateStockPosition(
  position: StockPosition,
): StockPositionValidationErrors {
  const errors: StockPositionValidationErrors = {};

  if (!position.ticker) {
    errors.ticker = "Ingresa el ticker.";
  }

  if (!position.name) {
    errors.name = "Ingresa el nombre.";
  }

  if (position.quantity <= 0) {
    errors.quantity = "La cantidad debe ser mayor que cero.";
  }

  if (position.averagePrice <= 0) {
    errors.averagePrice = "El precio promedio debe ser mayor que cero.";
  }

  if (position.currentPrice <= 0) {
    errors.currentPrice = "El precio actual debe ser mayor que cero.";
  }

  return errors;
}

export function analyzeStockPortfolio(
  positions: StockPosition[],
): StockPortfolioAnalysis {
  const normalizedPositions = positions.map(normalizeStockPosition);
  const investedCost = normalizedPositions.reduce(
    (total, position) => total + position.quantity * position.averagePrice,
    0,
  );
  const currentValue = normalizedPositions.reduce(
    (total, position) => total + position.quantity * position.currentPrice,
    0,
  );
  const totalGain = currentValue - investedCost;
  const returnPercent =
    investedCost > 0 ? (totalGain / investedCost) * 100 : 0;
  const positionsWithAnalysis = normalizedPositions.map((position) => {
    const positionInvestedCost = position.quantity * position.averagePrice;
    const positionCurrentValue = position.quantity * position.currentPrice;
    const gain = positionCurrentValue - positionInvestedCost;

    return {
      ...position,
      investedCost: positionInvestedCost,
      currentValue: positionCurrentValue,
      gain,
      returnPercent:
        positionInvestedCost > 0 ? (gain / positionInvestedCost) * 100 : 0,
      allocationPercent:
        currentValue > 0 ? (positionCurrentValue / currentValue) * 100 : 0,
    };
  });

  const valueByRegion = new Map<StockPositionRegion, number>();

  for (const position of positionsWithAnalysis) {
    valueByRegion.set(
      position.region,
      (valueByRegion.get(position.region) ?? 0) + position.currentValue,
    );
  }

  const regionAllocation = [...valueByRegion.entries()]
    .map(([region, regionCurrentValue]) => ({
      region,
      currentValue: regionCurrentValue,
      percent:
        currentValue > 0 ? (regionCurrentValue / currentValue) * 100 : 0,
    }))
    .filter((allocation) => allocation.currentValue > 0)
    .sort((left, right) => right.currentValue - left.currentValue);

  return {
    positions: positionsWithAnalysis,
    investedCost,
    currentValue,
    totalGain,
    returnPercent,
    regionAllocation,
  };
}

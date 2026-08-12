export type StockPortfolioDonutInput = {
  id: string;
  ticker: string;
  name: string;
  currentValue: number;
};

export type StockPortfolioDonutPoint = {
  id: string;
  label: string;
  name: string;
  amount: number;
  sharePercent: number;
  isRemainder: boolean;
};

export type StockPortfolioDonutModel = {
  hasData: boolean;
  totalValue: number;
  points: StockPortfolioDonutPoint[];
};

const MAX_VISIBLE_POSITIONS = 6;

function normalizedValue(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

export function buildStockPortfolioDonutModel(
  positions: StockPortfolioDonutInput[],
): StockPortfolioDonutModel {
  const sortedPositions = positions
    .map((position) => ({
      ...position,
      currentValue: normalizedValue(position.currentValue),
    }))
    .filter((position) => position.currentValue > 0)
    .sort((left, right) => right.currentValue - left.currentValue);
  const totalValue = sortedPositions.reduce(
    (total, position) => total + position.currentValue,
    0,
  );
  const visiblePositions = sortedPositions.slice(0, MAX_VISIBLE_POSITIONS);
  const remainderValue = sortedPositions
    .slice(MAX_VISIBLE_POSITIONS)
    .reduce((total, position) => total + position.currentValue, 0);
  const points = [
    ...visiblePositions.map((position) => ({
      id: position.id,
      label: position.ticker,
      name: position.name,
      amount: position.currentValue,
      isRemainder: false,
    })),
    ...(remainderValue > 0
      ? [
          {
            id: "other-positions",
            label: "Otros",
            name: "Otras posiciones",
            amount: remainderValue,
            isRemainder: true,
          },
        ]
      : []),
  ].map((point) => ({
    ...point,
    sharePercent: totalValue > 0 ? (point.amount / totalValue) * 100 : 0,
  }));

  return {
    hasData: totalValue > 0,
    totalValue,
    points,
  };
}

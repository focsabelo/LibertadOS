export const currencyFormatter = new Intl.NumberFormat("es-UY", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export const exactCurrencyFormatter = new Intl.NumberFormat("es-UY", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const percentFormatter = new Intl.NumberFormat("es-UY", {
  maximumFractionDigits: 1,
});

export const fixedPercentFormatter = new Intl.NumberFormat("es-UY", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const progressFormatter = new Intl.NumberFormat("es-UY", {
  maximumFractionDigits: 2,
});

export function formatGoalProgress(percent: number, target: number) {
  return target > 0 ? `${progressFormatter.format(percent)}%` : "Sin calcular";
}

export const numberFormatter = new Intl.NumberFormat("es-UY", {
  maximumFractionDigits: 1,
});

const exactNumberFormatter = new Intl.NumberFormat("es-UY", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatExactCurrencyCode(currency: string, amount: number) {
  const normalized = currency.trim().toUpperCase() || "USD";

  try {
    return new Intl.NumberFormat("es-UY", {
      style: "currency",
      currency: normalized,
      currencyDisplay: "code",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    const sign = amount < 0 ? "-" : "";
    return `${sign}${normalized} ${exactNumberFormatter.format(Math.abs(amount))}`;
  }
}

export function formatCurrencyAmount(
  currency: string,
  amount: number,
  maximumFractionDigits = 0,
) {
  try {
    return new Intl.NumberFormat("es-UY", {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits,
    }).format(amount);
  } catch {
    return `${currency} ${numberFormatter.format(amount)}`;
  }
}

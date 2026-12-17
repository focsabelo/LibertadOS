export const currencyFormatter = new Intl.NumberFormat("es-UY", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export const percentFormatter = new Intl.NumberFormat("es-UY", {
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

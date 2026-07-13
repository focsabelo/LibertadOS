export const currencyFormatter = new Intl.NumberFormat("es-UY", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatCurrency(currency: string, amount: number) {
  if (currency.toUpperCase() === "UYU") {
    return `UYU ${amount.toLocaleString("es-UY", {
      maximumFractionDigits: 0,
    })}`;
  }

  try {
    return new Intl.NumberFormat("es-UY", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("es-UY", {
      maximumFractionDigits: 0,
    })}`;
  }
}

export function formatCurrencyWithCents(currency: string, amount: number) {
  if (currency.toUpperCase() === "UYU") {
    return `UYU ${amount.toLocaleString("es-UY", {
      maximumFractionDigits: 2,
    })}`;
  }

  try {
    return new Intl.NumberFormat("es-UY", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("es-UY", {
      maximumFractionDigits: 2,
    })}`;
  }
}

export const percentFormatter = new Intl.NumberFormat("es-UY", {
  maximumFractionDigits: 0,
});

export const detectedControlClass =
  "libertad-field h-11 w-full rounded-md px-2 text-sm text-stone-900";

export const NOTE_CURRENCIES = ["UYU", "USD", "ARS", "EUR"] as const;

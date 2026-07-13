import type { DailyUsdQuote } from "./financial-notes/types";

const UY_DOLAR_API_USD_URL = "https://uy.dolarapi.com/v1/cotizaciones/usd";

type DolarApiUsdResponse = {
  compra?: number;
  venta?: number;
  fechaActualizacion?: string;
};

let pendingQuote: Promise<DailyUsdQuote> | undefined;

export function fetchDailyUsdQuote(): Promise<DailyUsdQuote> {
  if (!pendingQuote) {
    pendingQuote = requestDailyUsdQuote().catch((error) => {
      pendingQuote = undefined;
      throw error;
    });
  }

  return pendingQuote;
}

async function requestDailyUsdQuote(): Promise<DailyUsdQuote> {
  const response = await fetch(UY_DOLAR_API_USD_URL, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("No se pudo obtener la cotizacion USD/UYU.");
  }

  const data = (await response.json()) as DolarApiUsdResponse;
  const rate = normalizeUsdQuoteRate(data);

  if (!rate) {
    throw new Error("La cotizacion USD/UYU recibida no es valida.");
  }

  return {
    uyuPerUsd: rate,
    date: quoteDate(data.fechaActualizacion),
    source: "DolarAPI Uruguay",
  };
}

function normalizeUsdQuoteRate(data: DolarApiUsdResponse) {
  const venta = Number(data.venta);
  const compra = Number(data.compra);

  if (Number.isFinite(venta) && venta > 0) {
    return venta;
  }

  if (Number.isFinite(compra) && compra > 0) {
    return compra;
  }

  return 0;
}

function quoteDate(value?: string) {
  const parsed = value ? new Date(value) : new Date();

  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }

  return parsed.toISOString().slice(0, 10);
}

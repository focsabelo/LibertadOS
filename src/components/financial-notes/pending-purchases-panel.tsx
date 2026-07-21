import type { PendingPurchase } from "@/lib/pending-purchases";

export function PendingPurchasesPanel({
  purchases,
  selectedPurchaseId,
  busyPurchaseId,
  onRegister,
}: {
  purchases: PendingPurchase[];
  selectedPurchaseId?: string;
  busyPurchaseId?: string;
  onRegister: (purchase: PendingPurchase) => void;
}) {
  if (purchases.length === 0) return null;

  return (
    <section className="border-b border-stone-200 bg-amber-50/70 px-4 py-3 sm:px-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-stone-950">
            Compras pendientes
          </h3>
          <p className="mt-0.5 text-xs leading-5 text-stone-600">
            Completa y confirma cada gasto para detener sus recordatorios.
          </p>
        </div>
        <span className="libertad-number rounded-full bg-white px-2 py-1 text-xs font-semibold text-stone-700 ring-1 ring-stone-200">
          {purchases.length}
        </span>
      </div>

      <div className="mt-3 grid gap-2 lg:grid-cols-2">
        {purchases.map((purchase) => (
          <article
            id={`pending-purchase-${purchase.id}`}
            key={purchase.id}
            className={`flex flex-col gap-3 rounded-md border bg-white p-3 sm:flex-row sm:items-center sm:justify-between ${
              purchase.id === selectedPurchaseId
                ? "border-emerald-600 ring-2 ring-emerald-100"
                : "border-stone-200"
            }`}
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-stone-950">
                {purchase.merchant || "Compra con Apple Pay"}
              </p>
              <p className="mt-1 text-xs text-stone-500">
                {formatOccurrence(purchase.occurredAt)}
                {purchase.amount !== undefined
                  ? ` · ${formatAmount(purchase.amount, purchase.currency)}`
                  : " · Monto pendiente"}
              </p>
            </div>
            <button
              className="min-h-10 shrink-0 rounded-md bg-stone-950 px-3 text-sm font-semibold text-white transition-colors hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:bg-stone-300"
              disabled={busyPurchaseId === purchase.id}
              type="button"
              onClick={() => onRegister(purchase)}
            >
              {busyPurchaseId === purchase.id
                ? "Abriendo..."
                : "Registrar en Notas"}
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

function formatOccurrence(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Fecha no disponible";

  return new Intl.DateTimeFormat("es-UY", {
    timeZone: "America/Montevideo",
    dateStyle: "short",
    timeStyle: "short",
  }).format(parsed);
}

function formatAmount(amount: number, currency?: string) {
  if (!currency) return amount.toLocaleString("es-UY");

  try {
    return new Intl.NumberFormat("es-UY", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString("es-UY")} ${currency}`;
  }
}

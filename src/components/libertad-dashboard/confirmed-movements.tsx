import { useMemo, type MouseEventHandler } from "react";
import type { ConfirmedFinancialTransaction } from "../../lib/financial-notes/types";
import { toLocalDateKey } from "../../lib/local-date";
import { formatExactCurrencyCode } from "./formatting";

export const RECENT_MOVEMENTS_LIMIT = 3;

const actionLinkClass =
  "inline-flex min-h-11 w-fit shrink-0 items-center rounded-md px-2 text-sm font-semibold text-emerald-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

const dateFormatter = new Intl.DateTimeFormat("es-UY", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const movementTypeLabels: Record<ConfirmedFinancialTransaction["type"], string> = {
  gasto: "Gasto",
  ingreso: "Ingreso",
  inversion: "Inversión",
  ahorro: "Ahorro",
  deuda: "Deuda",
  decision: "Decisión",
};

const amountTone: Record<ConfirmedFinancialTransaction["type"], string> = {
  ingreso: "text-movement-income",
  gasto: "text-red-800",
  inversion: "text-movement-investment",
  ahorro: "text-movement-investment",
  deuda: "text-stone-950",
  decision: "text-stone-950",
};

export type OrderedConfirmedMovement = {
  movement: ConfirmedFinancialTransaction;
  date: string;
};

export function sortConfirmedMovements(
  transactions: readonly ConfirmedFinancialTransaction[],
): OrderedConfirmedMovement[] {
  return transactions
    .filter(
      (movement) =>
        movement.intent === "real" &&
        !movement.ignored &&
        Number.isFinite(movement.amount) &&
        movement.amount > 0,
    )
    .map((movement) => ({
      movement,
      date: validDateKey(movement.date) || validDateKey(movement.confirmedAt),
    }))
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        (b.movement.confirmedAt ?? "").localeCompare(a.movement.confirmedAt ?? ""),
    );
}

export function ConfirmedMovementsList({
  items,
  className = "mt-2",
  compact = false,
}: {
  items: readonly OrderedConfirmedMovement[];
  className?: string;
  compact?: boolean;
}) {
  return (
    <ul className={`${className} divide-y divide-stone-200 border-t border-stone-200`}>
      {items.map(({ date, movement }) => {
        const title =
          movement.noteTitle?.trim() ||
          movement.sourceText?.trim() ||
          "Movimiento sin título";
        const meta = `${movementTypeLabels[movement.type]}${
          movement.category && movement.category !== movement.type
            ? ` · ${movement.category.replaceAll("_", " ")}`
            : ""
        }`;
        const formattedDate = date ? (
          <time dateTime={date}>
            {dateFormatter.format(new Date(`${date}T00:00:00Z`))}
          </time>
        ) : (
          "Sin fecha"
        );

        return compact ? (
          <li
            key={movement.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 py-2"
          >
            <div className="min-w-0 sm:flex sm:items-baseline sm:gap-2">
              <p className="truncate text-sm font-medium text-stone-950">
                {title}
              </p>
              <p className="truncate text-xs text-stone-500">{meta}</p>
            </div>
            <div className="shrink-0 text-right sm:flex sm:items-baseline sm:gap-3">
              <p className={`libertad-number text-sm font-semibold ${amountTone[movement.type]}`}>
                {formatMovementAmount(movement)}
              </p>
              <p className="text-xs text-stone-500">{formattedDate}</p>
            </div>
          </li>
        ) : (
          <li
            key={movement.id}
            className="grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 py-3.5"
          >
            <div className="min-w-0">
              <p className="line-clamp-2 break-words text-sm font-semibold">
                {title}
              </p>
              <p className="mt-0.5 break-words text-sm text-stone-600">{meta}</p>
            </div>
            <div className="max-w-36 text-right sm:max-w-none">
              <p className={`libertad-number break-words text-sm font-semibold ${amountTone[movement.type]}`}>
                {formatMovementAmount(movement)}
              </p>
              <p className="mt-0.5 text-xs text-stone-600">{formattedDate}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ConfirmedMovementsPanel({
  transactions,
  onNavigate,
}: {
  transactions: readonly ConfirmedFinancialTransaction[];
  onNavigate?: MouseEventHandler<HTMLAnchorElement>;
}) {
  const movements = useMemo(() => sortConfirmedMovements(transactions), [transactions]);
  const count = movements.length;
  const countLabel =
    count === 0
      ? "Sin movimientos confirmados todavía."
      : count === 1
        ? "1 movimiento confirmado"
        : `${count} movimientos confirmados`;

  return (
    <section
      aria-labelledby="all-movements-heading"
      className="libertad-surface rounded-lg px-5 py-4 sm:px-7 sm:py-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h2 id="all-movements-heading" className="text-xl font-semibold text-stone-950">
            Movimientos confirmados
          </h2>
          <p className="mt-1 text-sm text-stone-600">{countLabel}</p>
        </div>
        <a className={`${actionLinkClass} -ml-2 sm:ml-0`} href="#notas" onClick={onNavigate}>
          Abrir Notas
        </a>
      </div>

      {count > 0 ? (
        <ConfirmedMovementsList className="mt-3" items={movements} />
      ) : (
        <p className="mt-3 border-t border-stone-200 pt-4 text-sm text-stone-600">
          Tus movimientos van a aparecer acá después de confirmarlos en Notas.
        </p>
      )}
    </section>
  );
}

function validDateKey(rawDate: string) {
  const date = toLocalDateKey(rawDate);
  return Number.isFinite(Date.parse(date)) ? date : "";
}

function formatMovementAmount(movement: ConfirmedFinancialTransaction) {
  const sign =
    movement.type === "gasto" ? "−" : movement.type === "ingreso" ? "+" : "";
  return sign + formatExactCurrencyCode(movement.currency || "USD", movement.amount);
}

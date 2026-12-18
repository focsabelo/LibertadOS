"use client";

import { useState, type ReactNode } from "react";
import {
  incomeRuleSuggestion,
  type DebtAnalysis,
  type DebtRisk,
} from "@/lib/finance";
import {
  EDITABLE_FINANCIAL_TYPES,
  financialTypeLabel,
  intentLabel,
  isConfirmable,
  type AntiErrorRiskLevel,
  type DetectedFinancialItem,
  type FinancialType,
  type TransactionIntent,
} from "@/lib/financial-notes";
import {
  isNoteInvestmentDestination,
  type InvestmentDestinationOption,
} from "@/lib/investment-destinations";
import {
  currencyFormatter,
  detectedControlClass,
  formatCurrency,
  formatCurrencyWithCents,
  NOTE_CURRENCIES,
  percentFormatter,
} from "./presentation";

export type DetectedSummary = {
  total: number;
  real: number;
  blocked: number;
  ignored: number;
  core: number;
  impulse: number;
  antiError: number;
  highRisk: number;
  freedomImpact: number;
  potentialFreedomImpact: number;
};

export function DetectedDataPanel({
  busy,
  className = "",
  investmentDestinations,
  items,
  summary,
  onUpdateItem,
}: {
  busy?: boolean;
  className?: string;
  investmentDestinations: InvestmentDestinationOption[];
  items: DetectedFinancialItem[];
  summary: DetectedSummary;
  onUpdateItem: (
    itemId: string,
    patch: Partial<DetectedFinancialItem>,
  ) => void;
}) {
  return (
    <aside
      aria-busy={busy}
      className={`${className} border-t border-stone-200 bg-[var(--surface-muted)] p-4 transition-opacity xl:border-l xl:border-t-0 ${
        busy ? "pointer-events-none opacity-70" : ""
      }`}
    >
      <div className="sticky top-4 max-h-[calc(100vh-2rem)] overflow-auto pr-1 libertad-scroll">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-semibold text-stone-800">
            Datos detectados
          </h3>
          <div className="flex flex-wrap justify-end gap-2">
            {busy ? <StatusPill label="Analizando..." tone="neutral" /> : null}
            <StatusPill label={summary.total.toString()} tone="neutral" />
          </div>
        </div>

        <div className="mt-4 grid gap-3">
          {items.length === 0 ? (
            <div className="rounded-md border border-dashed border-stone-300 bg-white p-4 text-sm leading-6 text-stone-600">
              La deteccion aparece cuando escribis una nota.
            </div>
          ) : (
            items.map((item) => (
              <DetectedItemCard
                investmentDestinations={investmentDestinations}
                key={item.id}
                item={item}
                onUpdate={(patch) => onUpdateItem(item.id, patch)}
              />
            ))
          )}
        </div>
      </div>
    </aside>
  );
}

function DetectedItemCard({
  item,
  investmentDestinations,
  onUpdate,
}: {
  item: DetectedFinancialItem;
  investmentDestinations: InvestmentDestinationOption[];
  onUpdate: (patch: Partial<DetectedFinancialItem>) => void;
}) {
  const investmentDestinationIds = investmentDestinations.map(
    (destination) => destination.value,
  );
  const confirmableOptions = { investmentDestinationIds };
  const blocked = !isConfirmable(item, confirmableOptions);
  const missingInvestmentDestination =
    item.type === "inversion" &&
    item.intent === "real" &&
    item.amount > 0 &&
    !item.ignored &&
    !isNoteInvestmentDestination(item.category, investmentDestinationIds);
  const editableType = isEditableNoteType(item.type);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [freedomImpactHelpPinned, setFreedomImpactHelpPinned] = useState(false);
  const [freedomImpactHelpHovered, setFreedomImpactHelpHovered] =
    useState(false);
  const detailsId = `detected-item-details-${item.id}`;
  const freedomImpactHelpId = `freedom-impact-help-${item.id}`;
  const freedomImpactHelpOpen =
    freedomImpactHelpPinned || freedomImpactHelpHovered;
  const selectedInvestmentDestination = investmentDestinations.find(
    (destination) => destination.value === item.category,
  );
  const showExpenseFlags = item.type === "gasto";
  const fireImpactLabel =
    isConfirmable(item, confirmableOptions)
      ? "Impacto en libertad"
      : "Impacto no guardado";
  const antiErrorFireImpactLabel =
    isConfirmable(item, confirmableOptions)
      ? "Impacto en libertad"
      : "Impacto no guardado";

  return (
    <div
      className={`rounded-md border bg-white p-3 transition-colors ${
        item.ignored
          ? "border-stone-200 opacity-60"
          : blocked
            ? "border-amber-200 bg-amber-50/40"
            : "border-stone-200"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-stone-950">
              {noteFinancialTypeLabel(item.type)}
            </p>
            {item.coreExpense ? <StatusPill label="clave" tone="green" /> : null}
            {item.impulse ? <StatusPill label="impulsivo" tone="amber" /> : null}
            {item.antiErrorReview?.applies ? (
              <StatusPill
                label={`riesgo ${item.antiErrorReview.riskLevel}`}
                tone={riskTone(item.antiErrorReview.riskLevel)}
              />
            ) : null}
          </div>
          <p className="mt-1 text-xs leading-5 text-stone-600">
            {item.sourceText}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-medium text-stone-500">
            <span className="libertad-number font-semibold text-stone-900">
              {formatCurrency(item.currency, item.amount)}
            </span>
            <span>{intentLabel(item.intent)}</span>
            <span>{item.date}</span>
            {selectedInvestmentDestination ? (
              <span>{selectedInvestmentDestination.label}</span>
            ) : null}
          </div>
        </div>
        <button
          className="min-h-11 rounded-md border border-stone-300 bg-white px-2 py-2 text-xs font-medium text-stone-700 transition-colors hover:border-stone-400 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          type="button"
          onClick={() => onUpdate({ ignored: !item.ignored })}
        >
          {item.ignored ? "Usar" : "Ignorar"}
        </button>
      </div>

      {missingInvestmentDestination ? (
        <div className="mt-3">
          <FieldRow label="Destino">
            <select
              autoComplete="off"
              className={detectedControlClass}
              name={`investment-destination-${item.id}`}
              value=""
              onChange={(event) => onUpdate({ category: event.target.value })}
            >
              <option value="">Elegi una inversion</option>
              {investmentDestinations.map((destination) => (
                <option key={destination.value} value={destination.value}>
                  {destination.label}
                </option>
              ))}
            </select>
          </FieldRow>
        </div>
      ) : null}

      {showExpenseFlags ? (
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <TogglePill
            active={item.coreExpense}
            label="Clave"
            onClick={() => onUpdate({ coreExpense: !item.coreExpense })}
          />
          <TogglePill
            active={item.impulse}
            label="Impulsivo"
            onClick={() => onUpdate({ impulse: !item.impulse })}
          />
        </div>
      ) : null}

      <button
        aria-controls={detailsId}
        aria-expanded={detailsOpen}
        className="mt-3 min-h-10 w-full rounded-md border border-stone-200 bg-stone-50 px-3 text-left text-xs font-semibold text-stone-700 transition-colors hover:border-stone-300 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        type="button"
        onClick={() => setDetailsOpen((open) => !open)}
      >
        {detailsOpen ? "Ocultar detalles" : "Editar detalles"}
      </button>

      {detailsOpen ? (
        <div className="mt-3" id={detailsId}>
      <div className="grid gap-2">
        <FieldRow label="Tipo">
          {editableType ? (
            <select
              autoComplete="off"
              className={detectedControlClass}
              name={`type-${item.id}`}
              value={item.type}
              onChange={(event) =>
                onUpdate({ type: event.target.value as FinancialType })
              }
            >
              {EDITABLE_FINANCIAL_TYPES.map((type) => (
                <option key={type} value={type}>
                  {financialTypeLabel(type)}
                </option>
              ))}
            </select>
          ) : (
            <div className={`${detectedControlClass} flex items-center bg-stone-100`}>
              {noteFinancialTypeLabel(item.type)}
            </div>
          )}
        </FieldRow>

        {item.type === "inversion" && !missingInvestmentDestination ? (
          <FieldRow label="Destino">
            <select
              autoComplete="off"
              className={detectedControlClass}
              name={`investment-destination-${item.id}`}
              value={
                investmentDestinationIds.includes(item.category)
                  ? item.category
                  : ""
              }
              onChange={(event) => onUpdate({ category: event.target.value })}
            >
              <option value="">Elegí una inversión</option>
              {investmentDestinations.map((destination) => (
                <option key={destination.value} value={destination.value}>
                  {destination.label}
                </option>
              ))}
            </select>
          </FieldRow>
        ) : null}

        <FieldRow label="Monto">
          <input
            autoComplete="off"
            className={`${detectedControlClass} libertad-number`}
            inputMode="decimal"
            min="0"
            name={`amount-${item.id}`}
            type="number"
            value={item.amount}
            onChange={(event) => onUpdate({ amount: Number(event.target.value) })}
          />
        </FieldRow>

        <FieldRow label="Fecha">
          <input
            autoComplete="off"
            className={detectedControlClass}
            name={`date-${item.id}`}
            type="date"
            value={item.date}
            onChange={(event) => onUpdate({ date: event.target.value })}
          />
        </FieldRow>

        <FieldRow label="Estado">
          <select
            autoComplete="off"
            className={detectedControlClass}
            name={`intent-${item.id}`}
            value={item.intent}
            onChange={(event) =>
              onUpdate({ intent: event.target.value as TransactionIntent })
            }
          >
            {["real", "intencion", "pensado", "negado"].map((intent) => (
              <option key={intent} value={intent}>
                {intentLabel(intent as TransactionIntent)}
              </option>
            ))}
          </select>
        </FieldRow>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <TogglePill
          active={item.recurring}
          label="Recurrente"
          onClick={() => onUpdate({ recurring: !item.recurring })}
        />
        <label className="grid min-h-11 gap-1 rounded-md bg-stone-100 px-2 py-1.5 text-stone-700">
          <span className="text-[0.68rem] font-medium uppercase tracking-[0.06em] text-stone-500">
            Moneda
          </span>
          <select
            autoComplete="off"
            className="w-full bg-transparent text-xs font-semibold text-stone-900 outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            name={`currency-${item.id}`}
            value={item.currency}
            onChange={(event) => onUpdate({ currency: event.target.value })}
          >
            {NOTE_CURRENCIES.map((currency) => (
              <option key={currency} value={currency}>
                {currency}
              </option>
            ))}
          </select>
        </label>
      </div>
        </div>
      ) : null}

      {item.usdConversion ? (
        <div className="mt-3 rounded-md border border-sky-100 bg-sky-50 px-3 py-2 text-xs leading-5 text-sky-950">
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 font-medium">Equiv. USD</span>
            <span className="libertad-number shrink-0 text-right font-semibold">
              {formatCurrencyWithCents(
                item.usdConversion.convertedCurrency,
                item.usdConversion.convertedAmount,
              )}
            </span>
          </div>
          <p className="mt-1 text-sky-900">
            {formatCurrency(item.usdConversion.originalCurrency, item.usdConversion.originalAmount)} /{" "}
            {item.usdConversion.rate.toLocaleString("es-UY", {
              maximumFractionDigits: 2,
            })}{" "}
            UYU por USD - {item.usdConversion.date}
          </p>
        </div>
      ) : null}

      <div className="relative mt-3 rounded-md border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs leading-5 text-emerald-950">
        <div className="flex items-center gap-1.5">
          <span className="min-w-0">
            {fireImpactLabel}: {formatCurrency(item.currency, item.freedomImpact)}
          </span>
          <button
            aria-controls={freedomImpactHelpId}
            aria-describedby={
              freedomImpactHelpOpen ? freedomImpactHelpId : undefined
            }
            aria-expanded={freedomImpactHelpOpen}
            aria-label="Qué significa impacto en libertad"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-emerald-800 transition-colors hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-700"
            type="button"
            onBlur={() => {
              setFreedomImpactHelpPinned(false);
              setFreedomImpactHelpHovered(false);
            }}
            onClick={() => setFreedomImpactHelpPinned((open) => !open)}
            onFocus={() => setFreedomImpactHelpHovered(true)}
            onMouseEnter={() => setFreedomImpactHelpHovered(true)}
            onMouseLeave={() => setFreedomImpactHelpHovered(false)}
          >
            <span
              aria-hidden="true"
              className="flex h-4 w-4 items-center justify-center rounded-full border border-current text-[10px] font-bold leading-none"
            >
              i
            </span>
          </button>
        </div>

        {freedomImpactHelpOpen ? (
          <div
            className="absolute bottom-full left-0 right-0 z-30 mb-2 rounded-md border border-stone-700 bg-stone-950 p-3 text-xs font-normal leading-5 text-white shadow-lg"
            id={freedomImpactHelpId}
            role="tooltip"
          >
            <p>
              Este valor estima cuánto capital invertido necesitarías para
              cubrir este gasto para siempre, usando la regla del 4 %.
            </p>
            <p className="mt-1 font-semibold text-emerald-200">
              {formatCurrency(item.currency, item.amount)} × 25 ={" "}
              {formatCurrency(item.currency, item.freedomImpact)}.
            </p>
            <p className="mt-1 text-stone-300">
              No significa que ese dinero se descuente ahora de tu patrimonio.
            </p>
          </div>
        ) : null}
      </div>

      {item.debt ? <DebtCostPanel debt={item.debt} itemId={item.id} /> : null}

      {item.antiErrorReview?.applies ? (
        <AntiErrorPanel item={item} fireImpactLabel={antiErrorFireImpactLabel} />
      ) : null}

      {item.type === "ingreso" ? <IncomeSuggestionPanel item={item} /> : null}

      {blocked ? (
        <div className="mt-2 rounded-md border border-amber-100 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-950">
          {item.money.conversionStatus === "missing"
            ? "Falta la cotización a USD. Revisá la moneda y el importe antes de confirmar."
            : missingInvestmentDestination
            ? "Elegí dónde invertiste antes de confirmar."
            : "No se guarda en Notas. Solo gastos, compras grandes, ingresos o inversiones reales con destino pasan al dashboard."}
        </div>
      ) : null}
    </div>
  );
}

function isEditableNoteType(
  type: FinancialType,
): type is (typeof EDITABLE_FINANCIAL_TYPES)[number] {
  return EDITABLE_FINANCIAL_TYPES.some((editableType) => editableType === type);
}

function noteFinancialTypeLabel(type: FinancialType) {
  if (type === "decision") {
    return "No registrable";
  }

  if (type === "ahorro" || type === "deuda") {
    return "Fuera de Notas";
  }

  return financialTypeLabel(type);
}

function AntiErrorPanel({
  item,
  fireImpactLabel,
}: {
  item: DetectedFinancialItem;
  fireImpactLabel: string;
}) {
  const [detailsOpen, setDetailsOpen] = useState(
    item.antiErrorReview?.riskLevel === "alto",
  );
  const review = item.antiErrorReview;
  const detailsId = `anti-error-details-${item.id}`;

  if (!review) {
    return null;
  }

  const panelTone =
    review.riskLevel === "alto"
      ? "border-red-200 bg-red-50/60 text-red-950"
      : review.riskLevel === "medio"
        ? "border-amber-200 bg-amber-50/70 text-amber-950"
        : "border-emerald-200 bg-emerald-50/70 text-emerald-950";
  const chipTone =
    review.riskLevel === "alto"
      ? "border-red-200 text-red-950"
      : review.riskLevel === "medio"
        ? "border-amber-200 text-amber-950"
        : "border-emerald-200 text-emerald-950";

  return (
    <div className={`mt-3 rounded-md border px-3 py-3 text-xs leading-5 ${panelTone}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">Filtro anti-error</p>
          <p className="mt-0.5 text-xs opacity-80">
            Compra grande revisable antes de guardar.
          </p>
        </div>
        <StatusPill
          label={`riesgo ${review.riskLevel}`}
          tone={riskTone(review.riskLevel)}
        />
      </div>

      <div className="mt-3 grid gap-1 rounded-md border border-stone-200/90 bg-white/80 p-3">
        <SuggestionLine
          label="Costo mensual"
          value={formatOptionalMoney(review.monthlyCost)}
        />
        <SuggestionLine
          label={fireImpactLabel}
          value={formatOptionalMoney(review.fireImpact)}
        />
      </div>

      <div className="mt-2 rounded-md border border-white/80 bg-white px-3 py-2">
        <p className="font-semibold">Accion concreta</p>
        <p className="mt-1">{antiErrorActionLabel(review.suggestedAction)}</p>
      </div>

      {review.confirmableBlockReason ? (
        <div className="mt-2 rounded-md border border-white/80 bg-white px-3 py-2">
          {review.confirmableBlockReason}
        </div>
      ) : null}

      <button
        aria-controls={detailsId}
        aria-expanded={detailsOpen}
        className="mt-2 min-h-10 w-full rounded-md border border-white/80 bg-white px-3 text-left font-semibold transition-colors hover:bg-white/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
        type="button"
        onClick={() => setDetailsOpen((open) => !open)}
      >
        {detailsOpen ? "Ocultar analisis" : "Ver analisis completo"}
      </button>

      {detailsOpen ? (
        <div id={detailsId}>
          <div className="mt-3 grid gap-2 rounded-md border border-stone-200/90 bg-white/80 p-3">
            <SuggestionLine
              label="Costo anual"
              value={formatOptionalMoney(review.annualCost)}
            />
            <SuggestionLine
              label="Si lo invierto"
              value={formatOptionalMoney(review.investmentAlternative)}
            />
          </div>

      {review.signals.length > 0 ? (
        <div className="mt-3">
          <p className="font-semibold">Senales detectadas</p>
          <ul className="mt-2 grid gap-1.5">
            {review.signals.map((signal) => (
              <li
                key={signal}
                className="grid grid-cols-[6px_minmax(0,1fr)] gap-2"
              >
                <span
                  aria-hidden="true"
                  className="mt-2 h-1.5 w-1.5 rounded-full bg-current opacity-70"
                />
                <span>{signal}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {review.detectedEnemies.length > 0 ? (
        <div className="mt-3">
          <p className="font-semibold">Enemigos financieros detectados</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {review.detectedEnemies.map((enemy) => (
              <span
                key={enemy}
                className={`rounded-full border bg-white px-2 py-0.5 font-medium ${chipTone}`}
              >
                {enemy}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-3">
        <p className="font-semibold">Preguntas del filtro</p>
        <ul className="mt-2 grid gap-1.5">
          {review.checklist.map((question) => (
            <li
              key={question}
              className="grid grid-cols-[14px_minmax(0,1fr)] gap-2"
            >
              <span
                aria-hidden="true"
                className={`mt-1 h-3.5 w-3.5 rounded-[3px] border bg-white ${chipTone}`}
              />
              <span>{question}</span>
            </li>
          ))}
        </ul>
      </div>

      {review.recommendation ? (
        <div className="mt-3 rounded-md border border-white/80 bg-white px-3 py-2 font-semibold">
          Pausa sugerida: {review.recommendation}.
        </div>
      ) : null}
        </div>
      ) : null}
    </div>
  );
}

function antiErrorActionLabel(
  action: NonNullable<DetectedFinancialItem["antiErrorReview"]>["suggestedAction"],
) {
  const labels = {
    esperar: "Esperar 48 horas antes de registrar si no ocurrio.",
    revisar: "Revisar costo mensual, deuda y margen antes de confirmar.",
    descartar: "Descartar la alerta si la nota confirma que no ocurrio.",
    confirmar: "Confirmar solo si el movimiento ya ocurrio y fue revisado.",
    convertir_en_plan: "Dejarlo fuera del dashboard si todavia no ocurrio.",
  };

  return labels[action];
}

function DebtCostPanel({
  debt,
  itemId,
}: {
  debt: DebtAnalysis;
  itemId: string;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsId = `debt-details-${itemId}`;

  return (
    <div className="mt-3 rounded-md border border-sky-100 bg-sky-50 px-3 py-3 text-xs leading-5 text-sky-950">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">Costo real de deuda</p>
          <p className="mt-0.5 text-xs text-sky-900">
            Lectura separada del movimiento confirmado.
          </p>
        </div>
        <StatusPill label={debtRiskLabel(debt.risk)} tone={debtRiskTone(debt.risk)} />
      </div>

      <div className="mt-3 grid gap-1 rounded-md border border-stone-200/90 bg-white/80 p-3">
        <SuggestionLine
          label="Cuota mensual"
          value={formatOptionalMoney(debt.monthlyMarginImpact)}
        />
        <SuggestionLine
          label="Impacto en libertad"
          value={formatOptionalMoney(debt.fireImpact)}
        />
      </div>

      <button
        aria-controls={detailsId}
        aria-expanded={detailsOpen}
        className="mt-2 min-h-10 w-full rounded-md border border-white/80 bg-white px-3 text-left font-semibold text-sky-950 transition-colors hover:bg-white/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
        type="button"
        onClick={() => setDetailsOpen((open) => !open)}
      >
        {detailsOpen ? "Ocultar costo completo" : "Ver costo completo"}
      </button>

      {detailsOpen ? (
        <div id={detailsId}>

      <div className="mt-3 grid gap-2 rounded-md border border-stone-200/90 bg-white/80 p-3">
        <SuggestionLine label="Tipo" value={debtKindLabel(debt.kind)} />
        <SuggestionLine
          label="Cuota mensual"
          value={formatOptionalMoney(debt.monthlyMarginImpact)}
        />
        <SuggestionLine
          label="Costo total"
          value={formatOptionalMoney(debt.totalCost)}
        />
        <SuggestionLine
          label="Intereses"
          value={formatOptionalMoney(debt.totalInterest)}
        />
        <SuggestionLine
          label="Costo anual"
          value={formatOptionalMoney(debt.annualCost)}
        />
        <SuggestionLine
          label="Impacto en libertad"
          value={formatOptionalMoney(debt.fireImpact)}
        />
        <SuggestionLine
          label="TAE estimada"
          value={formatOptionalPercent(debt.effectiveAnnualRate)}
        />
        <SuggestionLine
          label="Incertidumbre"
          value={debtCertaintyLabel(debt.certainty)}
        />
        <SuggestionLine label="Uso" value={debtUseLabel(debt.use)} />
      </div>

      {debt.missingFields.length > 0 ? (
        <div className="mt-3 rounded-md border border-white/80 bg-white px-3 py-2">
          <p className="font-semibold">Datos faltantes</p>
          <p className="mt-1 text-sky-900">
            {debt.missingFields.join(", ")}. Faltan cuota, plazo o tasa para
            estimar presion mensual.
          </p>
        </div>
      ) : null}

      {debt.signals.length > 0 ? (
        <ul className="mt-3 grid gap-1.5">
          {debt.signals.map((signal) => (
            <li key={signal} className="grid grid-cols-[6px_minmax(0,1fr)] gap-2">
              <span
                aria-hidden="true"
                className="mt-2 h-1.5 w-1.5 rounded-full bg-current opacity-70"
              />
              <span>{signal}</span>
            </li>
          ))}
        </ul>
      ) : null}
        </div>
      ) : null}
    </div>
  );
}

function IncomeSuggestionPanel({ item }: { item: DetectedFinancialItem }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsId = `income-suggestion-details-${item.id}`;
  const suggestionUsesUsd = item.money.conversionStatus !== "missing";
  const suggestion = incomeRuleSuggestion(
    suggestionUsesUsd ? item.money.usdAmount : item.amount,
    Boolean(item.incomeIncrease),
  );
  const formatSuggestionAmount = (amount: number) =>
    suggestionUsesUsd
      ? formatCurrencyWithCents("USD", amount)
      : formatCurrencyWithCents(item.currency, amount);

  return (
    <div className="mt-3 rounded-md border border-sky-100 bg-sky-50 px-3 py-2 text-xs leading-5 text-sky-950">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">Reglas automaticas sugeridas</p>
        <span className="rounded-full bg-white px-2 py-0.5 font-medium text-sky-900">
          No confirmado
        </span>
      </div>
      <div className="mt-2 rounded-md border border-stone-200/90 bg-white/70 p-3">
        <SuggestionLine
          label="Inversion sugerida"
          value={formatSuggestionAmount(suggestion.suggestedInvestment)}
        />
      </div>
      <button
        aria-controls={detailsId}
        aria-expanded={detailsOpen}
        className="mt-2 min-h-10 w-full rounded-md border border-white/80 bg-white px-3 text-left font-semibold text-sky-950 transition-colors hover:bg-white/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
        type="button"
        onClick={() => setDetailsOpen((open) => !open)}
      >
        {detailsOpen ? "Ocultar distribucion" : "Ver distribucion sugerida"}
      </button>
      {detailsOpen ? (
        <div id={detailsId}>
      <div className="mt-2 grid gap-1.5 rounded-md border border-stone-200/90 bg-white/70 p-3">
        <SuggestionLine
          label={
            suggestion.isIncreaseRule
              ? "70% ahorro/inversion"
              : "Inversion sugerida"
          }
          value={formatSuggestionAmount(suggestion.suggestedInvestment)}
        />
        {suggestion.isIncreaseRule ? (
          <>
            <SuggestionLine
              label="20% mejora de vida"
              value={formatSuggestionAmount(suggestion.lifestyleUpgrade)}
            />
            <SuggestionLine
              label="10% gusto personal"
              value={formatSuggestionAmount(suggestion.personalTreat)}
            />
          </>
        ) : null}
        <SuggestionLine
          label="Tasa sugerida"
          value={`${percentFormatter.format(suggestion.savingRate)}%`}
        />
      </div>
      <p className="mt-2 text-sky-900">
        Sugerencia visual: no mueve dinero ni crea transacciones.
      </p>
        </div>
      ) : null}
    </div>
  );
}

function SuggestionLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="min-w-0">{label}</span>
      <span className="libertad-number shrink-0 text-right font-semibold">
        {value}
      </span>
    </div>
  );
}

function formatOptionalMoney(value?: number) {
  return value && value > 0 ? currencyFormatter.format(value) : "No aplica";
}

function formatOptionalPercent(value?: number) {
  return value && value > 0 ? `${percentFormatter.format(value)}%` : "No aplica";
}

function FieldRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="grid grid-cols-[86px_minmax(0,1fr)] items-center gap-2">
      <span className="text-xs font-medium text-stone-600">{label}</span>
      {children}
    </label>
  );
}

function TogglePill({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-pressed={active}
      className={`min-h-11 rounded-md px-2 py-2 text-left font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
        active
          ? "bg-stone-950 text-white"
          : "bg-stone-100 text-stone-700 hover:bg-stone-200"
      }`}
      type="button"
      onClick={onClick}
    >
      {label}
    </button>
  );
}

export function StatusPill({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "neutral" | "green" | "amber" | "red";
}) {
  const toneClasses = {
    neutral: "border-stone-200 bg-stone-50 text-stone-700",
    green: "border-emerald-200 bg-emerald-50 text-emerald-800",
    amber: "border-amber-200 bg-amber-50 text-amber-900",
    red: "border-red-200 bg-red-50 text-red-800",
  };

  return (
    <span
      className={`inline-flex min-h-7 items-center rounded-full border px-2.5 text-xs font-medium ${toneClasses[tone]}`}
    >
      {label}
    </span>
  );
}

function riskTone(riskLevel: AntiErrorRiskLevel) {
  if (riskLevel === "alto") {
    return "red";
  }

  if (riskLevel === "medio") {
    return "amber";
  }

  return "green";
}

function debtRiskTone(riskLevel: DebtRisk) {
  if (riskLevel === "alto") {
    return "red";
  }

  if (riskLevel === "medio") {
    return "amber";
  }

  if (riskLevel === "sin_datos") {
    return "neutral";
  }

  return "green";
}

function debtRiskLabel(riskLevel: DebtRisk) {
  return riskLevel === "sin_datos"
    ? "sin datos"
    : `riesgo ${riskLevel}`;
}

function debtCertaintyLabel(certainty?: DebtAnalysis["certainty"]) {
  const labels: Record<NonNullable<DebtAnalysis["certainty"]>, string> = {
    completa: "Completa",
    parcial: "Parcial",
    insuficiente: "Insuficiente",
  };

  return certainty ? labels[certainty] : "Sin clasificar";
}

function debtKindLabel(kind: DebtAnalysis["kind"]) {
  const labels: Record<DebtAnalysis["kind"], string> = {
    tarjeta: "Tarjeta",
    compra_cuotas: "Compra en cuotas",
    prestamo: "Prestamo",
    hipoteca: "Hipoteca",
    auto: "Auto",
    deuda_informal: "Deuda",
    financiacion: "Financiacion",
    pago_minimo: "Pago minimo",
    gasto_tarjeta: "Gasto con tarjeta",
  };

  return labels[kind];
}

function debtUseLabel(use: DebtAnalysis["use"]) {
  const labels: Record<DebtAnalysis["use"], string> = {
    herramienta: "Herramienta",
    consumo: "Consumo",
    mixta: "Mixta",
    desconocida: "Sin clasificar",
  };

  return labels[use];
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-md border border-dashed border-stone-300 bg-white p-4">
      <p className="text-sm font-semibold text-stone-800">{title}</p>
      <p className="mt-1 text-sm leading-6 text-stone-600">{body}</p>
    </div>
  );
}

export function summarizeDetectedItems(
  items: DetectedFinancialItem[],
  investmentDestinationIds?: readonly string[],
): DetectedSummary {
  return items.reduce<DetectedSummary>(
    (summary, item) => {
      summary.total += 1;

      const confirmable = isConfirmable(item, { investmentDestinationIds });

      if (item.ignored) {
        summary.ignored += 1;
      } else if (confirmable) {
        summary.real += 1;
      } else {
        summary.blocked += 1;
      }

      if (item.coreExpense) {
        summary.core += 1;
      }

      if (item.impulse) {
        summary.impulse += 1;
      }

      if (item.antiErrorReview?.applies) {
        summary.antiError += 1;
      }

      if (item.antiErrorReview?.riskLevel === "alto") {
        summary.highRisk += 1;
      }

      if (confirmable) {
        summary.freedomImpact += freedomImpactUsdForSummary(item);
      }

      if (!item.ignored && item.intent !== "real") {
        summary.potentialFreedomImpact += freedomImpactUsdForSummary(item);
      }

      return summary;
    },
    {
      total: 0,
      real: 0,
      blocked: 0,
      ignored: 0,
      core: 0,
      impulse: 0,
      antiError: 0,
      highRisk: 0,
      freedomImpact: 0,
      potentialFreedomImpact: 0,
    },
  );
}

function freedomImpactUsdForSummary(item: DetectedFinancialItem) {
  if (Number.isFinite(item.freedomImpactUsd)) {
    return item.freedomImpactUsd ?? 0;
  }

  if (item.currency.toUpperCase() === "USD") {
    return item.freedomImpact;
  }

  if (
    item.amount > 0 &&
    item.money &&
    item.money.conversionStatus !== "missing"
  ) {
    return item.freedomImpact * (item.money.usdAmount / item.amount);
  }

  return 0;
}

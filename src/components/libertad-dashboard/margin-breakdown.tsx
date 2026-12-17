import type { MouseEventHandler } from "react";
import type { FinancialMarginAnalysis } from "../../lib/finance/types";
import { formatCurrencyAmount } from "./formatting";

const signedDollars = new Intl.NumberFormat("es-UY", {
  style: "currency",
  currency: "USD",
  signDisplay: "exceptZero",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function MarginBreakdown({
  analysis,
  explainExpenses = false,
  onNavigate,
}: {
  analysis: FinancialMarginAnalysis;
  explainExpenses?: boolean;
  onNavigate?: MouseEventHandler<HTMLAnchorElement>;
}) {
  const sources = {
    confirmed: { label: "Ingresos de Notas", amount: analysis.monthlyIncome },
    estimated: { label: "Sueldo de Configuración", amount: analysis.estimatedMonthlyIncome },
    none: { label: "Sin ingresos registrados", amount: 0 },
  };
  const income = sources[analysis.marginIncomeSource];
  const rows: { label: string; amount: number; explanation?: string; href?: string }[] = [
    income,
    {
      label: "Gastos fijos",
      amount: -analysis.fixedMonthlyExpenses,
      explanation: "Fijos activos en Configuración más pagos recurrentes nuevos en Notas, sin duplicar.",
      href: "#configuracion-gastos",
    },
    {
      label: "Gastos variables",
      amount: -analysis.variableMonthlyExpenses,
      explanation: "Gastos puntuales confirmados en Notas este mes.",
      href: "#notas",
    },
    {
      label: "Cuotas de deuda",
      amount: -analysis.debtMonthlyPayments,
      explanation: "Cuotas mensuales de deudas activas, incluidas las de meses anteriores.",
    },
  ];

  return (
    <>
      <dl className="divide-y divide-stone-200 text-sm">
        {rows.map(({ label, amount, explanation, href }) => (
          <div key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 py-2">
            <dt className="text-stone-700">
              {href ? (
                <a
                  className="rounded-sm underline decoration-stone-400 underline-offset-4 transition-colors hover:text-emerald-800 hover:decoration-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                  href={href}
                  onClick={onNavigate}
                >
                  {label}
                </a>
              ) : (
                label
              )}
              {explainExpenses && explanation ? (
                <span className="mt-0.5 block text-xs leading-5 text-stone-600">{explanation}</span>
              ) : null}
            </dt>
            <dd className="libertad-number text-right font-medium text-stone-950">
              {signedDollars.format(amount)}
            </dd>
          </div>
        ))}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 pt-2 font-semibold">
          <dt>Disponible del mes</dt>
          <dd className={`libertad-number text-right ${analysis.availableMonthlyMargin < 0 ? "text-red-800" : "text-stone-950"}`}>
            {formatCurrencyAmount("USD", analysis.availableMonthlyMargin, 2)}
          </dd>
        </div>
      </dl>
      {analysis.marginIncomeSource === "confirmed" && analysis.estimatedMonthlyIncome > 0 ? (
        <p className="mt-3 text-xs leading-5 text-stone-600">
          El sueldo de {formatCurrencyAmount("USD", analysis.estimatedMonthlyIncome, 2)} se
          usa como referencia por separado. Este disponible toma los ingresos confirmados en Notas.
        </p>
      ) : null}
    </>
  );
}

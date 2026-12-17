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
}: {
  analysis: FinancialMarginAnalysis;
  explainExpenses?: boolean;
}) {
  const sources = {
    confirmed: { label: "Ingresos de Notas", amount: analysis.monthlyIncome },
    estimated: { label: "Sueldo de Configuración", amount: analysis.estimatedMonthlyIncome },
    none: { label: "Sin ingresos registrados", amount: 0 },
  };
  const income = sources[analysis.marginIncomeSource];
  const rows: { label: string; amount: number; explanation?: string }[] = [
    income,
    {
      label: "Gastos fijos",
      amount: -analysis.fixedMonthlyExpenses,
      explanation: "Fijos activos y recurrentes confirmados que todavía no están incluidos.",
    },
    {
      label: "Gastos variables",
      amount: -analysis.variableMonthlyExpenses,
      explanation: "Gastos no recurrentes confirmados este mes.",
    },
    {
      label: "Cuotas de deuda",
      amount: -analysis.debtMonthlyPayments,
      explanation: "Cuotas mensuales de deudas confirmadas, incluidas las de meses anteriores.",
    },
  ];

  return (
    <>
      <dl className="divide-y divide-stone-200 text-sm">
        {rows.map(({ label, amount, explanation }) => (
          <div key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 py-2">
            <dt className="text-stone-700">
              {label}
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
          <dt>Margen disponible</dt>
          <dd className={`libertad-number text-right ${analysis.availableMonthlyMargin < 0 ? "text-red-800" : "text-stone-950"}`}>
            {formatCurrencyAmount("USD", analysis.availableMonthlyMargin, 2)}
          </dd>
        </div>
      </dl>
      {analysis.marginIncomeSource === "confirmed" && analysis.estimatedMonthlyIncome > 0 ? (
        <p className="mt-3 text-xs leading-5 text-stone-600">
          El sueldo de {formatCurrencyAmount("USD", analysis.estimatedMonthlyIncome, 2)} se
          usa como referencia por separado. Este margen toma los ingresos confirmados en Notas.
        </p>
      ) : null}
    </>
  );
}

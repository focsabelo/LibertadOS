import type { MilestoneProgress } from "../../lib/finance/types";
import { currencyFormatter, numberFormatter } from "./formatting";

const basisLabels: Record<MilestoneProgress["milestone"]["basis"], string> = {
  invested_capital: "capital de inversiones",
  net_worth: "patrimonio neto",
  bot_operational_capital: "capital operativo confirmado del bot",
  section8_property_count: "propiedades Section 8 confirmadas",
  positive_cash_flow_property_count: "propiedades con cash flow neto positivo",
  manual: "seguimiento manual",
};

export function roadmapBasisLabel(basis: MilestoneProgress["milestone"]["basis"]) {
  return basisLabels[basis];
}

export function formatRoadmapValue(
  value: number,
  valueKind: MilestoneProgress["valueKind"],
  formatCurrency: (amount: number) => string = (amount) =>
    currencyFormatter.format(amount),
) {
  if (valueKind === "properties") {
    return `${numberFormatter.format(value)} ${
      Math.abs(value) === 1 ? "propiedad" : "propiedades"
    }`;
  }

  return formatCurrency(value);
}

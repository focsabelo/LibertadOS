import { existsSync, readFileSync } from "node:fs";
import {
  confirmedTransactionsSummary,
  freedomNumber,
} from "../src/lib/finance";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
}

const summary = confirmedTransactionsSummary([], {
  fixedMonthlyExpenses: [
    {
      name: "Transporte mensual",
      category: "transporte",
      monthlyAmount: 120,
      currency: "USD",
      active: true,
    },
    {
      name: "Comida vieja",
      category: "comida",
      monthlyAmount: 80,
      currency: "USD",
      active: false,
    },
  ],
});

assertEqual(
  summary.coreMonthlyExpenses.transporte,
  120,
  "active fixed transport expense is included in FIRE levers",
);
assertEqual(
  summary.coreMonthlyExpenses.comida,
  0,
  "inactive fixed core expenses are ignored",
);
assertEqual(
  summary.monthlyConfirmedExpenses,
  120,
  "active fixed expenses increase monthly FIRE lever expenses",
);
assertEqual(
  summary.confirmedFireNumber,
  freedomNumber(120),
  "active fixed expenses increase confirmed FIRE number",
);

const partialWithdrawalPanelPath =
  "src/components/libertad-dashboard/partial-withdrawal-panel.tsx";
const partialWithdrawalPanelSource = existsSync(partialWithdrawalPanelPath)
  ? readFileSync(partialWithdrawalPanelPath, "utf8")
  : "";
const dashboardSource = readFileSync(
  "src/components/libertad-dashboard.tsx",
  "utf8",
);
const lazySectionsSource = readFileSync(
  "src/components/libertad-dashboard/lazy-sections.tsx",
  "utf8",
);

assert(
  partialWithdrawalPanelSource.includes("Simulador de retiro parcial") &&
    partialWithdrawalPanelSource.includes("Meta ampliada") &&
    partialWithdrawalPanelSource.includes("Activar como regla de Politica") &&
    partialWithdrawalPanelSource.includes("rentabilidad futura") &&
    partialWithdrawalPanelSource.includes("no crea movimientos"),
  "partial-withdrawal panel should expose the safe simulation and explicit policy activation",
);
assert(
  dashboardSource.includes("<PartialWithdrawalPanel") &&
    dashboardSource.includes("activatePartialWithdrawalPolicy") &&
    lazySectionsSource.includes("partial-withdrawal-panel"),
  "Libertad should lazy-load and connect the partial-withdrawal simulator",
);

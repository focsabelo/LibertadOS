import { readFileSync } from "node:fs";

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

const notesSource = readFileSync(
  "src/components/financial-notes-module.tsx",
  "utf8",
);
const detectedSource = readFileSync(
  "src/components/financial-notes/detected-data-panel.tsx",
  "utf8",
);

assert(
  notesSource.includes(
    'type NotesMobileView = "notes" | "editor" | "detected"',
  ) &&
    notesSource.includes("mobileNotesView") &&
    notesSource.includes('aria-label="Vista de Notas"'),
  "Notas should separate list, editor, and detected data on mobile",
);

assert(
  notesSource.includes("quickCaptureOpen") &&
    notesSource.includes('aria-controls="quick-capture-actions"') &&
    notesSource.includes('id="quick-capture-actions"'),
  "quick capture should disclose its actions on demand",
);

assert(
  !notesSource.includes("<PreviewStat") &&
    notesSource.includes("sticky bottom-0") &&
    notesSource.includes("requiere revision") &&
    notesSource.includes("Impacto"),
  "Notas should replace duplicate metrics with one sticky confirmation summary",
);

assert(
  detectedSource.includes("detailsOpen") &&
    detectedSource.includes("detected-item-details-") &&
    detectedSource.includes("Editar detalles"),
  "detected items should disclose editable detail on demand",
);

assert(
  detectedSource.includes("anti-error-details-") &&
    detectedSource.includes("debt-details-") &&
    detectedSource.includes("income-suggestion-details-"),
  "secondary financial analysis should disclose full detail on demand",
);

assert(
  detectedSource.includes("showExpenseFlags") &&
    detectedSource.includes('item.type === "gasto"') &&
    detectedSource.includes("active={item.impulse}") &&
    detectedSource.includes("active={item.coreExpense}") &&
    detectedSource.includes('FieldRow label="Destino"') &&
    detectedSource.includes("missingInvestmentDestination"),
  "expense flags should stay editable only for expenses",
);

assert(
  detectedSource.includes("item.money.usdAmount") &&
    detectedSource.includes('formatCurrencyWithCents("USD"'),
  "income suggestions should use the converted USD amount before displaying USD",
);

assert(
  notesSource.includes("confirmDetectedItems") &&
    notesSource.includes("notePendingReconfirmation") &&
    detectedSource.includes("isConfirmable(item, confirmableOptions)"),
  "compact presentation should preserve explicit confirmation safeguards",
);

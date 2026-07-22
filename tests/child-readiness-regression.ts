import { existsSync, readFileSync } from "node:fs";
import {
  DEFAULT_CHILD_READINESS_CRITERIA,
  childReadinessProgress,
} from "../src/lib/child-readiness";
import {
  childReadinessFromRow,
  childReadinessToPayload,
} from "../src/lib/child-readiness-persistence";
import { primaryModules } from "../src/components/libertad-dashboard/types";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const panelPath =
  "src/components/libertad-dashboard/child-readiness-panel.tsx";
const migrationPath =
  "supabase/migrations/20260721120000_create_child_readiness_criteria.sql";

assert(existsSync(panelPath), "the child readiness panel should exist");
assert(existsSync(migrationPath), "child readiness should have a migration");
assert(
  DEFAULT_CHILD_READINESS_CRITERIA.length === 10,
  "child readiness should start with ten concrete criteria",
);
assert(
  DEFAULT_CHILD_READINESS_CRITERIA.some(
    (criterion) =>
      criterion.title.includes("USD 3.000") &&
      criterion.description.includes("12 meses"),
  ) &&
    DEFAULT_CHILD_READINESS_CRITERIA.some((criterion) =>
      criterion.title.includes("USD 50.000"),
    ) &&
    DEFAULT_CHILD_READINESS_CRITERIA.some(
      (criterion) =>
        criterion.title.includes("vivienda estable") &&
        criterion.title.includes("auto propio"),
    ),
  "the checklist should reflect the ten personal readiness conditions",
);

const pendingCriteria = DEFAULT_CHILD_READINESS_CRITERIA.map((criterion) => ({
  ...criterion,
  completed: false,
}));
const completeCriteria = pendingCriteria.map((criterion) => ({
  ...criterion,
  completed: true,
}));

assert(
  childReadinessProgress(pendingCriteria).ready === false,
  "the threshold should stay blocked while criteria are pending",
);
assert(
  childReadinessProgress(completeCriteria).ready === true &&
    childReadinessProgress(completeCriteria).percent === 100,
  "the threshold should activate only when every criterion is complete",
);

const payload = childReadinessToPayload("user-1", {
  ...completeCriteria[0],
  title: `  ${completeCriteria[0].title}  `,
});
assert(
  payload.user_id === "user-1" &&
    payload.completed === true &&
    payload.title === completeCriteria[0].title,
  "persistence should retain completion and normalize display text",
);

const parsedCriterion = childReadinessFromRow({
  criterion_key: payload.criterion_key,
  category: payload.category,
  title: payload.title,
  description: payload.description,
  completed: payload.completed,
  sort_order: payload.sort_order,
  updated_at: "2026-07-21T12:00:00.000Z",
});
assert(
  parsedCriterion.completed === true &&
    parsedCriterion.key === completeCriteria[0].key,
  "stored criteria should round-trip without losing their state",
);

const hijoModule = primaryModules.find((module) => String(module.id) === "hijo");
assert(!hijoModule, "primary navigation should keep Hijo inside Vida");

const panelSource = readFileSync(panelPath, "utf8");
const persistenceSource = readFileSync(
  "src/lib/child-readiness-persistence.ts",
  "utf8",
);
const migrationSource = readFileSync(migrationPath, "utf8");
const dashboardSource = readFileSync(
  "src/components/libertad-dashboard.tsx",
  "utf8",
);
const lifeSectionSource = readFileSync(
  "src/components/libertad-dashboard/life-section-panel.tsx",
  "utf8",
);
const navigationSource = readFileSync(
  "src/components/libertad-dashboard/use-dashboard-section-navigation.ts",
  "utf8",
);

assert(
  panelSource.includes("La decisión sigue en espera") &&
    panelSource.includes("Preparación completa") &&
    panelSource.includes('role="checkbox"'),
  "the panel should expose pending, complete, and accessible check states",
);
assert(
  panelSource.includes("Agregar criterio") &&
    panelSource.includes("Editar criterio") &&
    panelSource.includes("Sí, eliminar") &&
    panelSource.includes("Categoría"),
  "criteria should be editable, creatable, removable, and recategorizable",
);
assert(
  persistenceSource.includes("createChildReadinessCriterion") &&
    persistenceSource.includes("deleteChildReadinessCriterion") &&
    persistenceSource.includes("if (currentCriteria.length > 0)") &&
    !persistenceSource.includes("ignoreDuplicates: true"),
  "editable criteria should persist without restoring removed defaults",
);
assert(
  dashboardSource.includes('activeSection === "vida"') &&
    dashboardSource.includes("LifeSectionPanel") &&
    lifeSectionSource.includes("ChildReadinessPanel") &&
    lifeSectionSource.includes('label: "Hijo"'),
  "the dashboard should render Hijo inside Vida",
);
assert(
  navigationSource.includes('hijo: "vida-hijo"') &&
    navigationSource.includes(
      'aliasedSection.startsWith(`${module.id}-`)',
    ),
  "old Hijo links should open its new nested location",
);
assert(
  migrationSource.includes(
    "alter table public.child_readiness_criteria enable row level security",
  ) &&
    migrationSource.includes("auth.uid() = user_id"),
  "private child readiness data should be protected by RLS",
);

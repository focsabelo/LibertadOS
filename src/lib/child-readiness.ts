export const CHILD_READINESS_CATEGORIES = [
  "decision",
  "finances",
  "daily-life",
  "health",
  "support",
] as const;

export type ChildReadinessCategory =
  (typeof CHILD_READINESS_CATEGORIES)[number];

export type ChildReadinessCriterion = {
  key: string;
  category: ChildReadinessCategory;
  title: string;
  description: string;
  completed: boolean;
  sortOrder: number;
  updatedAt?: string;
};

export type ChildReadinessCriterionSeed = Omit<
  ChildReadinessCriterion,
  "completed" | "updatedAt"
>;

export const CHILD_READINESS_CATEGORY_LABELS: Record<
  ChildReadinessCategory,
  string
> = {
  decision: "Decisión y vínculo",
  finances: "Base financiera",
  "daily-life": "Vida cotidiana",
  health: "Salud",
  support: "Apoyo",
};

export const DEFAULT_CHILD_READINESS_CRITERIA: ChildReadinessCriterionSeed[] = [
  {
    key: "shared-decision",
    category: "decision",
    title: "Los dos queremos tener un hijo de forma consciente",
    description:
      "Sin presión familiar, miedo a perder la relación ni expectativas externas.",
    sortOrder: 1,
  },
  {
    key: "care-agreement",
    category: "decision",
    title: "Estamos alineados sobre la crianza",
    description:
      "Acordamos valores, educación, disciplina, reparto de responsabilidades y cantidad de hijos.",
    sortOrder: 2,
  },
  {
    key: "expensive-debt",
    category: "finances",
    title: "Tenemos ingresos familiares netos superiores a USD 3.000 mensuales",
    description:
      "Los ingresos se mantuvieron estables durante al menos 12 meses.",
    sortOrder: 3,
  },
  {
    key: "emergency-fund",
    category: "finances",
    title: "Tenemos un fondo de emergencia de 12 meses",
    description:
      "El fondo cubre los gastos familiares esenciales y está disponible para imprevistos.",
    sortOrder: 4,
  },
  {
    key: "family-budget",
    category: "finances",
    title: "Tengo al menos USD 50.000 invertidos y una propiedad alquilada",
    description:
      "La propiedad produce flujo de caja positivo de forma sostenible.",
    sortOrder: 5,
  },
  {
    key: "stable-home",
    category: "daily-life",
    title: "Tenemos una vivienda estable y adecuada, y auto propio",
    description:
      "La base doméstica y la movilidad son adecuadas para la vida familiar.",
    sortOrder: 6,
  },
  {
    key: "work-care-plan",
    category: "daily-life",
    title: "Contamos con tiempo y un plan realista para cuidar al hijo",
    description:
      "Incluye trabajo, guardería, tareas domésticas, descanso y tiempo en pareja.",
    sortOrder: 7,
  },
  {
    key: "health-consultation",
    category: "health",
    title: "Tenemos estabilidad emocional suficiente",
    description:
      "Podemos atravesar estrés, falta de sueño, cambios de rutina y conflictos sin dañar la relación ni al niño.",
    sortOrder: 8,
  },
  {
    key: "parenting-values",
    category: "support",
    title: "Contamos con una cobertura médica muy buena y acceso prioritario",
    description:
      "Cubre el embarazo, el parto, la atención pediátrica y las emergencias.",
    sortOrder: 9,
  },
  {
    key: "support-network",
    category: "support",
    title: "Tenemos una red de apoyo confiable",
    description:
      "Acordamos qué familiares, amigos o cuidadores podrían ayudarnos cuando lo necesitemos.",
    sortOrder: 10,
  },
];

export function isChildReadinessCategory(
  value: unknown,
): value is ChildReadinessCategory {
  return CHILD_READINESS_CATEGORIES.includes(
    value as ChildReadinessCategory,
  );
}

export function childReadinessProgress(criteria: ChildReadinessCriterion[]) {
  const total = criteria.length;
  const completed = criteria.filter((criterion) => criterion.completed).length;

  return {
    completed,
    total,
    remaining: Math.max(0, total - completed),
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
    ready: total > 0 && completed === total,
  };
}

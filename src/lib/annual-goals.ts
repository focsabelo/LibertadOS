export const ANNUAL_GOAL_STATUSES = ["in_progress", "completed"] as const;

export type AnnualGoalStatus = (typeof ANNUAL_GOAL_STATUSES)[number];

export type AnnualGoal = {
  id: string;
  key: string;
  year: number;
  title: string;
  deadlineLabel: string;
  dueDate?: string;
  status: AnnualGoalStatus;
  progressCurrent?: number;
  progressTarget?: number;
  progressUnit?: string;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
};

export type AnnualGoalSeed = Omit<AnnualGoal, "id" | "createdAt" | "updatedAt">;

export const DEFAULT_2026_ANNUAL_GOALS: AnnualGoalSeed[] = [
  {
    key: "bot-ms",
    year: 2026,
    title: "Tengo USD 5.000 invertidos en el bot de MS.",
    deadlineLabel: "Antes del 31/12/2026",
    dueDate: "2026-12-31",
    status: "in_progress",
    progressCurrent: 2_000,
    progressTarget: 5_000,
    progressUnit: "USD",
    sortOrder: 1,
  },
  {
    key: "athletic-body",
    year: 2026,
    title:
      "Peso 80 kg con un cuerpo atlético y musculoso que me encanta.",
    deadlineLabel: "Antes de septiembre de 2026",
    dueDate: "2026-08-31",
    status: "in_progress",
    sortOrder: 2,
  },
  {
    key: "pilot-course",
    year: 2026,
    title: "Apruebo el curso teórico de alumno piloto.",
    deadlineLabel: "Febrero de 2026",
    dueDate: "2026-02-28",
    status: "completed",
    sortOrder: 3,
  },
  {
    key: "wardrobe",
    year: 2026,
    title: "Tengo un ropero completo con ropa que me gusta y me queda bien.",
    deadlineLabel: "Antes de octubre de 2026",
    dueDate: "2026-09-30",
    status: "in_progress",
    sortOrder: 4,
  },
  {
    key: "relationship",
    year: 2026,
    title:
      "Estoy en una relación de pareja con una mujer femenina, que me atrae profundamente a nivel físico y emocional, y con la que me siento alineado y en paz.",
    deadlineLabel: "Antes de diciembre de 2026",
    dueDate: "2026-11-30",
    status: "completed",
    sortOrder: 5,
  },
  {
    key: "university-first-semester",
    year: 2026,
    title: "Apruebo las 4 materias del primer semestre de la facultad.",
    deadlineLabel: "Primer semestre de 2026",
    status: "in_progress",
    sortOrder: 6,
  },
];

export function isAnnualGoalStatus(value: unknown): value is AnnualGoalStatus {
  return ANNUAL_GOAL_STATUSES.includes(value as AnnualGoalStatus);
}

export function normalizeAnnualGoalProgress(current: number, target: number) {
  const safeTarget = Number.isFinite(target) && target > 0 ? target : 0;
  const safeCurrent = Number.isFinite(current) ? current : 0;
  return Math.min(safeTarget, Math.max(0, safeCurrent));
}

export function annualGoalProgressPercent(goal: AnnualGoal) {
  if (!goal.progressTarget || goal.progressTarget <= 0) return undefined;
  return (
    (normalizeAnnualGoalProgress(
      goal.progressCurrent ?? 0,
      goal.progressTarget,
    ) /
      goal.progressTarget) *
    100
  );
}

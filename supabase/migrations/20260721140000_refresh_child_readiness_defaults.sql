update public.child_readiness_criteria as criterion
set
  category = defaults.category,
  title = defaults.title,
  description = defaults.description,
  sort_order = defaults.sort_order
from (
  values
    (
      'shared-decision',
      'decision',
      'Los dos queremos tener un hijo de forma consciente',
      'Sin presión familiar, miedo a perder la relación ni expectativas externas.',
      1
    ),
    (
      'care-agreement',
      'decision',
      'Estamos alineados sobre la crianza',
      'Acordamos valores, educación, disciplina, reparto de responsabilidades y cantidad de hijos.',
      2
    ),
    (
      'expensive-debt',
      'finances',
      'Tenemos ingresos familiares netos superiores a USD 3.000 mensuales',
      'Los ingresos se mantuvieron estables durante al menos 12 meses.',
      3
    ),
    (
      'emergency-fund',
      'finances',
      'Tenemos un fondo de emergencia de 12 meses',
      'El fondo cubre los gastos familiares esenciales y está disponible para imprevistos.',
      4
    ),
    (
      'family-budget',
      'finances',
      'Tengo al menos USD 50.000 invertidos y una propiedad alquilada',
      'La propiedad produce flujo de caja positivo de forma sostenible.',
      5
    ),
    (
      'stable-home',
      'daily-life',
      'Tenemos una vivienda estable y adecuada, y auto propio',
      'La base doméstica y la movilidad son adecuadas para la vida familiar.',
      6
    ),
    (
      'work-care-plan',
      'daily-life',
      'Contamos con tiempo y un plan realista para cuidar al hijo',
      'Incluye trabajo, guardería, tareas domésticas, descanso y tiempo en pareja.',
      7
    ),
    (
      'health-consultation',
      'health',
      'Tenemos estabilidad emocional suficiente',
      'Podemos atravesar estrés, falta de sueño, cambios de rutina y conflictos sin dañar la relación ni al niño.',
      8
    ),
    (
      'parenting-values',
      'support',
      'Contamos con una cobertura médica muy buena y acceso prioritario',
      'Cubre el embarazo, el parto, la atención pediátrica y las emergencias.',
      9
    ),
    (
      'support-network',
      'support',
      'Tenemos una red de apoyo confiable',
      'Acordamos qué familiares, amigos o cuidadores podrían ayudarnos cuando lo necesitemos.',
      10
    )
) as defaults(criterion_key, category, title, description, sort_order)
where criterion.criterion_key = defaults.criterion_key;

# Optimización quirúrgica del código

## Objetivo

Reducir trabajo innecesario en el cliente y bajar el costo de mantenimiento de Libertad OS sin cambiar fórmulas financieras, interpretación de notas, persistencia de datos ni presentación visual.

## Alcance

- Reemplazar el barrel dinámico `secondary-panels.ts` por imports dinámicos directos a cada panel.
- Extraer del componente principal la navegación por hash y los tres autosaves debounced a hooks pequeños y enfocados.
- Mantener en `LibertadDashboard` el estado financiero y las mutaciones de dominio para evitar una reescritura riesgosa.
- Hacer que `npm run lint` ignore worktrees y artefactos de desarrollo ajenos a la aplicación.
- Eliminar los fallbacks `VITE_SUPABASE_*`; Next.js expondrá al cliente únicamente las variables `NEXT_PUBLIC_*` que ya consume `supabase-client.ts`.
- Dejar de versionar dos artefactos accidentales de la raíz: una captura temporal y un archivo de salida de terminal.

## Arquitectura

### Carga diferida

Cada export de `lazy-sections.tsx` importará directamente el archivo que define su panel. Los dos paneles que viven en `weekly-roadmap-panel.tsx` compartirán ese módulo; el resto tendrá una frontera de chunk independiente. Se eliminará `secondary-panels.ts` porque ya no tendrá consumidores.

### Navegación

`useDashboardSectionNavigation` será dueño de `activeSection`, la sincronización inicial con `window.location.hash`, los listeners `hashchange`/`popstate` y `selectSection`. Mantendrá los alias históricos `semana`, `aumentos` y `estilo`.

### Autosave

`useDashboardAutosave` será dueño del estado de guardado, errores, debounce de 450 ms y guardas que evitan persistir inmediatamente los datos recién cargados. Recibirá los mismos valores que hoy observan los tres efectos y devolverá `saveStatus`, `saveError`, `setSaveStatus` y `setSaveError` para las mutaciones explícitas que ya existen.

Cuando `hasLoaded` sea falso, el hook rearmará sus tres guardas. Así conserva el comportamiento al cerrar sesión o cambiar de usuario sin exponer refs al componente principal.

## Datos y seguridad

No se cambia el modelo de datos, Supabase, RLS, migraciones ni confirmación de notas. `next.config.ts` dejará de copiar variables `VITE_*` al bundle. `process.env.NEXT_PUBLIC_SUPABASE_URL` y `process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY` seguirán siendo las únicas entradas del cliente.

## Pruebas

- Una regresión estática comprobará imports dinámicos directos y ausencia del barrel.
- Una regresión estática comprobará que el dashboard delega navegación y autosave a los hooks.
- Una regresión de configuración comprobará el ignore de `.worktrees/**` y la ausencia de `VITE_SUPABASE_*`.
- Se ejecutarán lint dirigido, suite completa de regresión y build de producción.
- Se compararán los chunks de producción antes y después para confirmar que el barrel de aproximadamente 509 KB sin comprimir dejó de ser una única frontera dinámica.

## Fuera de alcance

- Cambios visuales o de copy.
- Cambios en parser, fórmulas, cálculos de libertad o reglas financieras.
- Nuevas dependencias.
- Refactor completo de `supabase-persistence.ts` o de todos los handlers del dashboard.


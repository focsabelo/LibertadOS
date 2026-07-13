# Revisión mensual compacta

## Objetivo

Reducir la altura y la carga textual inicial de `Revisión` sin ocultar el estado financiero del mes ni modificar el cierre mensual confirmado, la revisión semanal o las fórmulas financieras.

## Alcance

El cambio se limita a `MonthlyReviewPanel`. `MonthlyFinancialClosurePanel` y `WeeklyExecutionPanel` mantienen su comportamiento y su orden actuales.

## Jerarquía propuesta

1. Un encabezado compacto combina `Revisión mensual`, el mes actual y el estado del mes.
2. La primera lectura muestra cuatro cifras: resultado, ingresos, gastos y tasa de ahorro.
3. Una fila secundaria muestra inversión realizada, deuda agregada, compras grandes y compras impulsivas sin descripciones permanentes.
4. El flujo mensual de entradas y salidas permanece visible cuando existen datos confirmados.
5. La evolución histórica y la comparación contra el mes anterior quedan dentro de un único control `Ver evolución y comparación`, cerrado por defecto.
6. El estado vacío permanece visible y conserva las instrucciones para cargar sueldo y movimientos reales.

## Comportamiento responsive

- En móvil, las cuatro cifras principales se muestran en una grilla de dos columnas.
- En pantallas medianas y grandes, se muestran en una sola fila de cuatro columnas.
- La fila secundaria puede envolver sus elementos sin forzar desplazamiento horizontal.
- El control de evolución mantiene un objetivo táctil de al menos 44 px y un foco de teclado visible.

## Estados e interacción

- Sin datos confirmados: se muestra el encabezado, las cifras en cero y el estado vacío; no se renderizan flujo, evolución ni comparación.
- Con datos confirmados: el flujo mensual es visible y la evolución/comparación está cerrada por defecto.
- Al abrir `Ver evolución y comparación`, aparecen juntos el historial reciente y la comparación contra el mes anterior.
- La interacción usa un botón con `aria-expanded` y `aria-controls`; no cambia rutas ni persiste preferencia.

## Datos y seguridad financiera

- No cambian `MonthlyReviewAnalysis`, sus fórmulas ni la selección de movimientos confirmados.
- No se crean, guardan, confirman ni eliminan transacciones.
- No cambia el ciclo de borrador, cierre o reapertura mensual.
- Resultado significa ingresos menos gastos y presión mensual de deuda, igual que en la implementación actual.
- Inversión, deuda y señales de compras conservan exactamente sus valores actuales; solo cambia su presentación.

## Componentes afectados

- `src/components/libertad-dashboard/monthly-review-panel.tsx`: nueva jerarquía, fila secundaria y divulgación de evolución.
- `tests/monthly-review-trend-regression.ts`: regresión de estructura compacta, contenido preservado y accesibilidad del control.
- `CHANGELOG.md`: registro del cambio visible para el usuario.

## Verificación

- La prueba de regresión debe fallar con la estructura anterior y pasar con el nuevo diseño.
- Ejecutar la prueba mensual enfocada, ESLint sobre los archivos tocados y TypeScript sin emitir archivos.
- Revisar el diff para confirmar que no se modifican fórmulas, persistencia ni los otros dos paneles de `Revisión`.

## Fuera de alcance

- Pestañas o navegación interna para toda la sección.
- Cambios en el cierre financiero mensual.
- Cambios en la revisión semanal.
- Nuevas métricas, fórmulas, dependencias o persistencia de estado visual.

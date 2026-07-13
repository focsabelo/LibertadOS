# Cierre mensual compacto

## Objetivo

Reducir la altura y el texto permanente del cierre mensual sin debilitar la revisión manual previa al cierre, alterar datos financieros ni cambiar el ciclo de borrador, cierre y reapertura.

## Alcance

El cambio se limita a `MonthlyFinancialClosurePanel`. El resumen mensual ya compactado y `WeeklyExecutionPanel` conservan su estructura y comportamiento.

## Jerarquía visible

1. El encabezado muestra `Cierre mensual`, el selector de mes y el estado del cierre.
2. Patrimonio, capital invertido, resultado mensual y deuda total permanecen siempre visibles.
3. El texto introductorio y las explicaciones repetidas dejan de ocupar espacio permanente.
4. Los meses cerrados muestran el resumen, la nota del mes si existe y la acción para reabrir.

## Revisión del borrador

- Un borrador muestra el control `Revisar datos del cierre`, cerrado por defecto.
- Al abrirlo aparecen ingreso base, patrimonio, capital invertido, deuda total y nota del mes.
- `Guardar borrador`, `Regenerar con datos actuales` y `Cerrar mes` se muestran dentro de esta revisión.
- El usuario no puede iniciar el cierre sin abrir antes `Revisar datos del cierre`.
- Si el mes todavía no se puede cerrar, la revisión sigue permitiendo editar y guardar el borrador; `Cerrar mes` permanece deshabilitado.
- La confirmación final existente sigue apareciendo después de pulsar `Cerrar mes` y conserva sus mensajes y botones actuales.

## Comparación y detalle

- Comparación contra el cierre anterior y conteos congelados se agrupan dentro de `Ver comparación y detalle`.
- El control empieza cerrado y usa un elemento `details` o un botón accesible equivalente.
- Al abrirlo, la comparación solo aparece cuando existe un cierre anterior confirmado; los conteos de patrimonio, inversiones y negocios mantienen sus estados vacíos actuales.

## Estados y errores

- Los errores de persistencia continúan visibles fuera de regiones colapsadas y mantienen `role="alert"`.
- El aviso de que el mes actual no puede cerrarse permanece visible.
- Durante guardado, los controles conservan sus estados deshabilitados y el texto `Guardando…`.
- Reabrir un mes cerrado conserva la confirmación explícita existente.
- Cambiar de mes remonta el panel mediante la clave actual del dashboard, por lo que las divulgaciones vuelven a su estado cerrado.

## Accesibilidad y responsive

- `Revisar datos del cierre` usa `aria-expanded` y `aria-controls`.
- Los controles mantienen foco visible y una altura táctil mínima de 44 px.
- Las cuatro métricas se organizan en dos columnas en móvil y cuatro en pantallas amplias.
- Los campos editables conservan dos columnas cuando hay espacio y una sola columna en móvil.
- El contenido oculto no permanece enfocable.

## Datos y seguridad financiera

- No cambian `MonthlyFinancialClosure`, `MonthlyFinancialClosureSummary`, comparaciones, fórmulas ni callbacks.
- No se crean transacciones al guardar o cerrar.
- No se modifica Supabase, persistencia local, versiones ni snapshots.
- Los controles de cierre y reapertura mantienen una segunda confirmación explícita.
- La presentación no altera los valores actuales ni los datos confirmados del dashboard.

## Archivos afectados

- `src/components/libertad-dashboard/monthly-financial-closure-panel.tsx`: jerarquía compacta y divulgación del formulario.
- `tests/monthly-financial-closure-regression.ts`: regresión de revisión previa, acciones preservadas y detalle agrupado.
- `CHANGELOG.md`: registro del cambio visible.

## Verificación

- Crear primero una regresión que falle con el panel actual.
- Ejecutar la suite financiera/parser, ESLint de los archivos tocados y TypeScript sin emitir.
- Revisar el diff para confirmar que no cambian fórmulas, persistencia, callbacks ni otros paneles de `Revisión`.
- No usar navegador o previsualización local.

## Fuera de alcance

- Cambios en el resumen mensual o la revisión semanal.
- Nuevos campos, métricas, fórmulas o dependencias.
- Persistir qué regiones están abiertas.
- Cambiar las reglas que determinan cuándo puede cerrarse un mes.

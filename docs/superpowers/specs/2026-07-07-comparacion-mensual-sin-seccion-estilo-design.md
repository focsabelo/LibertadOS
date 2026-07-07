# Comparacion mensual sin seccion de estilo de vida

## Objetivo

Simplificar Revision retirando la seccion dedicada a inflacion del estilo de vida, sin perder la comparacion util contra el mes anterior.

## Alcance

- Eliminar de Revision el panel completo `LifestyleInflationPanel`.
- Integrar una franja compacta `Contra el mes anterior` dentro de `Evolucion mensual`.
- Mostrar solamente las variaciones de ingresos, gastos, resultado y tasa de ahorro.
- Mantener el calculo basado exclusivamente en movimientos reales confirmados.
- Si no existe un mes anterior comparable, mostrar `Falta un mes comparable`.

## Presentacion

La comparacion aparecera dentro del bloque de evolucion, antes del listado mensual. Cada indicador mostrara el cambio con signo positivo o negativo y una jerarquia visual sobria. El color comunicara la consecuencia del cambio: subir ingresos o resultado es favorable; subir gastos es desfavorable; la tasa de ahorro sigue el signo de su variacion.

No se conservaran en Revision el nivel de riesgo, las senales, las recomendaciones, el porcentaje de aumento absorbido ni la regla 70/20/10. Esa regla ya tiene su lugar en Politica y no necesita repetirse aqui.

## Datos y comportamiento

La franja se derivara de los mismos movimientos confirmados usados por la evolucion mensual. No creara registros, no modificara transacciones y no cambiara formulas financieras. Las intenciones, negaciones y elementos ignorados seguiran fuera del calculo.

El mes actual se comparara con el mes calendario inmediatamente anterior. Para evitar una comparacion enganosa, esta franja usara solo movimientos confirmados con fecha en ambos periodos y no incorporara el sueldo base configurado como si fuera un dato historico. El texto de apoyo aclarara esta diferencia respecto del total del mes actual.

## Cambios de codigo previstos

- Retirar el render, import y analisis exclusivo de `LifestyleInflationPanel` desde el dashboard cuando deje de tener consumidores.
- Extender el modelo de evolucion mensual con una comparacion actual/anterior.
- Renderizar la franja compacta en `MonthlyReviewTrend`.
- Eliminar el componente dedicado si ya no tiene consumidores, preservando otros paneles del mismo archivo.
- Actualizar las regresiones de evolucion mensual y navegacion de Revision.
- Registrar el cambio en `CHANGELOG.md`.

## Verificacion

- La seccion `Inflacion del estilo de vida` ya no aparece en Revision.
- `Evolucion mensual` muestra las cuatro variaciones cuando existen dos meses comparables.
- Sin mes anterior, aparece el estado breve correspondiente.
- Los calculos ignoran movimientos no reales o ignorados.
- Las pruebas enfocadas de Revision y TypeScript pasan.

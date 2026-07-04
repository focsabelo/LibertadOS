# Retirar las secciones Decisiones y Deuda

## Objetivo

Quitar `Decisiones` y `Deuda` de la interfaz de Libertad OS sin alterar notas, datos guardados, calculos de deuda ni la logica historica de interpretacion financiera.

## Alcance

- Eliminar `Decisiones` de la navegacion avanzada.
- Eliminar `Deuda` de la navegacion avanzada.
- Impedir que el dashboard renderice `DecisionModePanel`.
- Impedir que el dashboard renderice `DebtLoadPanel`.
- Retirar imports y tipos que queden sin uso por ese cambio.
- Enviar las alertas de deuda del dashboard hacia `Margen`, que ya contempla la presion mensual de deuda.
- Mantener intactos el parser, los tipos financieros, los calculos, el almacenamiento local existente y los datos historicos relacionados con decisiones y deudas.
- Actualizar el changelog por tratarse de un cambio visible.

## Comportamiento esperado

La aplicacion ya no ofrece entradas ni vistas dedicadas llamadas `Decisiones` o `Deuda`. Las alertas de deuda siguen siendo visibles, pero su accion abre `Margen`. El resto de los modulos conserva su orden y comportamiento. Los datos existentes no se eliminan ni se migran.

## Verificacion

La regresion de navegacion debe comprobar que `decisiones`, `deuda` y sus etiquetas no aparecen en ningun conjunto de modulos; que el dashboard no referencia ni renderiza `DecisionModePanel` o `DebtLoadPanel`; y que las alertas de deuda apuntan a `Margen`. Luego se ejecutara la prueba enfocada de navegacion y una comprobacion de TypeScript mediante el comando de pruebas existente.

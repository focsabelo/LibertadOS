# Retirar la seccion Decisiones

## Objetivo

Quitar `Decisiones` de la interfaz de Libertad OS sin alterar notas, datos guardados ni la logica historica de interpretacion financiera.

## Alcance

- Eliminar `Decisiones` de la navegacion avanzada.
- Impedir que el dashboard renderice `DecisionModePanel`.
- Retirar imports y tipos que queden sin uso por ese cambio.
- Mantener intactos el parser, los tipos financieros, el almacenamiento local existente y los datos historicos relacionados con decisiones.
- Actualizar el changelog por tratarse de un cambio visible.

## Comportamiento esperado

La aplicacion ya no ofrece una entrada ni una vista dedicada llamada `Decisiones`. El resto de los modulos conserva su orden y comportamiento. Los datos existentes no se eliminan ni se migran.

## Verificacion

La regresion de navegacion debe comprobar que `decisiones` y la etiqueta `Decisiones` no aparecen en ningun conjunto de modulos, y que el dashboard no referencia ni renderiza `DecisionModePanel`. Luego se ejecutara la prueba enfocada de navegacion y una comprobacion de TypeScript mediante el comando de pruebas existente.

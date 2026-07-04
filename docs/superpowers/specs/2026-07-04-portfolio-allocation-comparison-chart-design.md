# Comparacion visual de asignacion de inversiones

## Objetivo

Agregar una lectura visual compacta de la asignacion actual frente a la asignacion objetivo dentro de la seccion Inversiones. El grafico debe permitir detectar sobrepeso, bajo peso y capital aun no asignado sin reemplazar los controles editables ni alterar calculos financieros.

## Alcance

Esta entrega incorpora un unico grafico en Inversiones. No incluye graficos para Margen, Revision, Palancas, activos patrimoniales, negocios ni historial del bot.

El grafico utiliza exclusivamente `TargetPortfolioAnalysis`, por lo que no crea ni confirma movimientos y no modifica datos persistidos. Los cambios en los campos actuales u objetivos se reflejan de inmediato mediante el analisis ya existente.

## Ubicacion y jerarquia

El nuevo bloque aparece debajo de las tarjetas `Total actual` y `Clases alineadas`, antes del panel del bot. De este modo resume la cartera completa antes de entrar en el detalle operativo del bot y en las filas editables de cada activo.

El bloque usa la superficie visual existente de Libertad OS: fondo blanco, borde stone, esquinas contenidas y tipografia con numeros tabulares. No introduce una estetica de trading, gradientes decorativos ni una nueva paleta.

## Visualizacion elegida

Se muestran dos barras horizontales apiladas sobre la misma escala:

1. **Actual:** distribucion porcentual del capital actualmente cargado.
2. **Objetivo:** distribucion porcentual configurada para cada clase.

Las dos barras mantienen el mismo orden de activos y la misma asociacion cromatica. Debajo aparece una leyenda legible con nombre, porcentaje actual, porcentaje objetivo y estado (`Sobrepeso`, `Bajo peso` o `Alineado`). La leyenda conserva los valores exactos; las barras sirven para reconocimiento visual rapido.

Las clases con objetivo mayor que cero y valor actual cero permanecen visibles en la leyenda y en la barra objetivo. Esto hace visibles los faltantes de cartera.

## Objetivos incompletos o excedidos

- Si los objetivos suman menos de 100%, la barra objetivo reserva el tramo restante y lo etiqueta `Sin asignar`.
- Si suman exactamente 100%, la barra ocupa toda la escala sin tramo adicional.
- Si superan 100%, la barra mantiene la proporcion relativa de los objetivos dentro del ancho disponible y muestra una advertencia textual `Exceso +X%`. La advertencia existente de objetivos invalidos permanece visible.

La visualizacion nunca debe hacer parecer que un objetivo invalido suma 100% sin indicarlo expresamente.

## Estados

### Con capital actual

Se muestran ambas barras y la leyenda completa.

### Sin capital actual

La barra actual utiliza un estado vacio con el texto `Sin capital cargado`. La barra objetivo y la leyenda siguen visibles para orientar la carga inicial.

### Sin objetivos configurados

La barra objetivo utiliza el estado vacio `Sin objetivos configurados`. La asignacion actual se mantiene visible si existe capital.

### Clases ocultas

Solo se muestran las clases presentes en `analysis.assets`. Las clases base ocultas no reaparecen en el grafico hasta que el usuario las restaura, manteniendo coherencia con las filas editables.

### Valores pequenos

Los segmentos demasiado estrechos no muestran texto dentro de la barra. Sus valores exactos permanecen en la leyenda para evitar solapamientos y etiquetas ilegibles.

## Accesibilidad

- El color no es la unica fuente de informacion: cada activo tiene nombre, porcentajes y estado escritos.
- Las barras son decorativas para lectores de pantalla; la informacion equivalente se presenta como una lista semantica visible.
- No hay interacciones dependientes de hover ni tooltips necesarios para conocer un valor.
- La visualizacion respeta el orden de lectura: titulo, explicacion, barras y leyenda.
- Los tonos deben mantener contraste WCAG AA en textos y estados.
- El grafico no incorpora animaciones esenciales y respeta la preferencia de movimiento reducido del proyecto.

## Comportamiento responsive

En pantallas grandes, la leyenda puede usar dos columnas. En pantallas pequenas se presenta en una sola columna. Las barras ocupan el ancho disponible sin scroll horizontal y conservan una altura tactilmente neutra, ya que no son interactivas.

## Arquitectura

Se crea un componente enfocado en la comparacion de asignaciones dentro del modulo de cartera. Recibe el analisis calculado y no conoce persistencia, Supabase ni formularios.

La preparacion de segmentos se resuelve mediante una funcion pura que produce:

- identificador y etiqueta;
- porcentaje actual y objetivo;
- ancho visual de cada segmento;
- estado de alineacion;
- tramo sin asignar o exceso objetivo cuando corresponda.

La funcion pura permite verificar los casos limite sin acoplar las pruebas al marcado visual.

No se agrega una dependencia de graficos. React, Tailwind y CSS cubren el alcance con menos peso y mantienen el componente alineado con el stack actual.

## Pruebas y verificacion

La implementacion sigue TDD para la preparacion de datos:

1. Falla inicialmente una prueba que exige incluir clases con objetivo y valor actual cero.
2. Se verifican objetivos inferiores a 100% y el tramo `Sin asignar`.
3. Se verifican objetivos superiores a 100% y el valor de exceso.
4. Se verifica el estado sin capital actual.
5. Se ejecuta el chequeo enfocado de TypeScript/ESLint sobre los archivos modificados y una inspeccion responsive en el servidor local.

## Criterios de aceptacion

- La seccion Inversiones muestra Actual y Objetivo sobre una escala visual comparable.
- Todas las clases activas aparecen en un orden consistente.
- Una clase con objetivo y actual cero no desaparece de la leyenda.
- Los objetivos que no suman 100% nunca se representan como validos silenciosamente.
- Los valores exactos pueden comprenderse sin depender del color o de un tooltip.
- La edicion y persistencia actuales de cartera no cambian.
- No se agregan dependencias.
- Ningun otro modulo recibe graficos en esta entrega.

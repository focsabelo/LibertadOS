# Distribucion visual del margen financiero

## Objetivo

Agregar una lectura visual compacta que explique como el ingreso operativo del mes se distribuye entre gastos fijos, gastos variables, deuda y margen disponible. La visualizacion debe acelerar la lectura del modulo Margen sin modificar formulas, fuentes de datos ni persistencia.

## Alcance

Esta entrega incorpora un unico grafico en `FinancialMarginPanel`. No agrega graficos a Revision, Palancas, activos patrimoniales, negocios ni historial del bot.

El grafico consume exclusivamente `FinancialMarginAnalysis`. No recalcula movimientos ni cambia la prioridad actual de fuentes de ingreso: usa el mismo ingreso operativo que ya determina `availableMonthlyMargin`.

## Decision de tecnologia

La barra se implementa con React, Tailwind y CSS. No se agrega una dependencia porque esta visualizacion no necesita ejes, tooltips, escalas temporales ni interacciones complejas.

Recharts queda como opcion preferida para una entrega posterior que incorpore series temporales, empezando por el historial mensual del bot. Adoptar una libreria en ese momento permitira reutilizar ejes, lineas, barras, tooltips y comportamiento responsive en varios graficos, justificando el costo de la dependencia.

## Ubicacion y jerarquia

El nuevo bloque aparece debajo de las tarjetas principales de Margen y antes de los paneles `Margen operativo` y `Lectura practica`.

La jerarquia queda:

1. Estado y metricas exactas.
2. Distribucion visual del ingreso.
3. Lectura operativa y recomendacion.
4. Detalle mensual, libertad de decision y senales.

El bloque mantiene el lenguaje visual actual: fondo stone claro, borde discreto, numeros tabulares y etiquetas breves.

## Modelo visual

La visualizacion usa una barra horizontal sobre una escala comun. Los componentes monetarios son:

- gastos fijos;
- gastos variables;
- deuda mensual;
- margen disponible, solo cuando es positivo;
- deficit, cuando los egresos superan el ingreso.

La escala visual toma como maximo el mayor valor entre ingreso operativo y egresos totales. Esto evita ocultar un deficit o representar egresos superiores al ingreso como si ocuparan solamente 100%.

Una marca vertical indica el limite del ingreso operativo. Cuando el margen es positivo, la barra termina en ese limite y el tramo libre se representa como margen. Cuando existe deficit, los egresos continuan despues de la marca y el tramo excedente se enfatiza en rojo.

Debajo de la barra se muestra una leyenda con color, etiqueta, monto y porcentaje del ingreso cuando ese porcentaje puede calcularse. El color ayuda, pero nunca reemplaza los valores escritos.

## Fuente de ingreso

La visualizacion replica la regla actual de `analyzeFinancialMargin`:

- si existe ingreso real confirmado del mes, utiliza `monthlyIncome`;
- en caso contrario, utiliza `estimatedMonthlyIncome`;
- si ambos son cero, no inventa una base comparable.

Cuando existe sueldo y el calculo operativo esta usando ingreso confirmado, el sueldo alternativo permanece como referencia en las tarjetas y filas existentes. No se agrega una segunda barra porque podria sugerir que ambos ingresos se suman o representan dos presupuestos simultaneos.

## Estados

### Margen positivo

La barra contiene gastos fijos, variables, deuda y margen libre. La marca de ingreso coincide con el final de la barra.

### Margen en cero

Los egresos llegan exactamente a la marca de ingreso. La leyenda informa margen `USD 0` sin crear un segmento invisible obligatorio.

### Deficit

La barra se escala contra los egresos totales. La marca indica donde se agota el ingreso y el tramo que queda despues se presenta como deficit. La leyenda conserva los montos completos de cada categoria y el deficit total.

### Sin ingreso operativo

El bloque muestra `Sin ingreso para comparar`. Los egresos se presentan como composicion absoluta, con tratamiento de alerta, sin porcentajes sobre ingreso.

### Sin ingreso ni egresos

Se muestra un estado vacio sereno: `Carga sueldo, gastos o movimientos confirmados para ver la distribucion.` No aparece una barra vacia que pueda confundirse con margen total.

### Valores en cero

Los segmentos con valor cero no ocupan ancho visual. Sus filas pueden omitirse de la leyenda, excepto margen o deficit cuando sean necesarios para explicar el resultado.

## Accesibilidad

- La barra es decorativa para lectores de pantalla; la leyenda visible contiene la informacion equivalente.
- Cada fila muestra etiqueta y monto, sin depender del color.
- El deficit se identifica con texto ademas del tono rojo.
- No se requieren hover, tooltips ni interacciones de puntero.
- Los porcentajes usan texto de apoyo y no sustituyen los importes.
- La visualizacion no incorpora animaciones esenciales.

## Responsive

La barra ocupa el ancho disponible sin scroll horizontal. La leyenda usa dos columnas cuando hay espacio y una columna en movil. La marca de ingreso y sus etiquetas deben permanecer dentro del contenedor incluso en anchos reducidos.

## Arquitectura

Se crea una funcion pura de presentacion que recibe `FinancialMarginAnalysis` y produce:

- ingreso operativo y fuente;
- egresos totales y escala maxima;
- segmentos con monto, porcentaje del ingreso y ancho visual;
- posicion de la marca de ingreso;
- margen positivo o deficit;
- estado vacio o sin ingreso.

Un componente React enfocado renderiza ese modelo. `FinancialMarginPanel` solo lo ubica en la jerarquia existente. La funcion no conoce Supabase, transacciones individuales ni callbacks de configuracion.

## Pruebas

La implementacion sigue TDD para cubrir:

1. margen positivo con segmentos que completan el ingreso;
2. deficit con escala basada en egresos y marca de ingreso anterior al final;
3. uso de `estimatedMonthlyIncome` cuando no hay ingreso confirmado;
4. prioridad de `monthlyIncome` cuando existe ingreso confirmado;
5. estado sin ingreso con egresos;
6. estado vacio sin ingreso ni egresos;
7. valores negativos o no finitos normalizados para la presentacion.

## Criterios de aceptacion

- Margen muestra visualmente gastos fijos, variables, deuda y resultado mensual.
- El grafico replica el ingreso operativo del calculo existente sin cambiar formulas.
- Un deficit nunca se comprime ni se presenta como una distribucion valida dentro del ingreso.
- La informacion completa puede comprenderse sin colores o tooltips.
- Los estados sin ingreso y sin datos son explicitos.
- El componente responde a cambios de datos sin persistir nada.
- No se agregan dependencias.
- Ningun otro modulo recibe graficos en esta entrega.

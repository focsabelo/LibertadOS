# Simulador de retiro parcial y metas de libertad

## Estado

Diseno aprobado por el usuario al pedir implementar la propuesta presentada. La funcionalidad es descriptiva y no ejecuta retiros, aportes ni cambios patrimoniales.

## Proposito

Unificar las tres referencias patrimoniales sin hacerlas competir:

- el numero principal de libertad sigue siendo dinamico: gasto mensual deseado x 12 x 25;
- US$500.000 habilita evaluar un retiro parcial;
- US$1.000.000 queda como meta patrimonial ampliada de seguridad.

## Ubicacion

El simulador vive en la seccion `Libertad`, debajo del bloque principal del numero de libertad y antes de las palancas de gasto. No se crea una ruta ni una seccion nueva.

## Calculo

Una funcion pura recibe:

- patrimonio neto actual;
- capital de inversiones actual;
- ingreso laboral mensual;
- tasa anual de retiro simulada, 5% por defecto;
- porcentaje del ingreso laboral a reinvertir, 20% por defecto.

Devuelve:

- si el patrimonio alcanzo US$500.000;
- distancia hasta US$500.000;
- retiro anual y mensual calculados sobre capital de inversiones;
- reinversion mensual y anual del trabajo;
- progreso hacia US$1.000.000.

El patrimonio habilita la evaluacion, pero el retiro se calcula sobre capital invertido para no tratar vivienda, vehiculos u otros activos no liquidos como dinero retirable.

## Interfaz

El panel muestra:

- estado `Bloqueado para evaluar` o `Habilitado para evaluar`;
- retiro anual y mensual simulado;
- base de capital invertido usada;
- reinversion mensual del trabajo;
- progreso hacia la meta ampliada de US$1.000.000;
- campos editables para tasa de retiro y reinversion laboral.

Antes de US$500.000 se muestran igualmente los resultados como escenario, pero con una advertencia clara de que el hito no fue alcanzado.

## Activacion como politica

La simulacion no se guarda mientras se edita. El boton `Activar como regla de Politica` agrega o actualiza una regla personalizada estable con:

- titulo `Retiro parcial desde US$500K`;
- tasa de retiro elegida;
- reinversion laboral elegida;
- aclaracion de que requiere revision manual y no crea movimientos.

La regla usa la persistencia existente de la Politica de inversion. Activarla no modifica patrimonio, cartera, dashboard, roadmap ni transacciones confirmadas.

## Limites y validacion

- Las tasas se limitan al rango de 0% a 100%.
- Los valores no numericos se interpretan como 0 durante la simulacion.
- No se modelan impuestos, comisiones, inflacion, duracion de cartera ni rentabilidad futura.
- La interfaz declara esas exclusiones y no presenta el 5% como tasa segura o recomendada.

## Pruebas

- US$500.000 invertidos al 5% producen US$25.000 anuales y US$2.083,33 mensuales.
- Un patrimonio inferior a US$500.000 permanece bloqueado y muestra distancia.
- El retiro usa capital invertido, no patrimonio total.
- El 20% de ingreso laboral se calcula por separado.
- El progreso hacia US$1.000.000 queda limitado entre 0% y 100%.
- La activacion crea una sola regla estable y no duplica reglas existentes.

## Archivos previstos

- `src/lib/finance/partial-withdrawal.ts`;
- `src/lib/finance/types.ts`;
- `src/lib/finance.ts`;
- `src/components/libertad-dashboard/partial-withdrawal-panel.tsx`;
- `src/components/libertad-dashboard/lazy-sections.tsx`;
- `src/components/libertad-dashboard.tsx`;
- pruebas de regresion financieras y de interfaz;
- `docs/FILOSOFIA_INVERSION.md`;
- `CHANGELOG.md`.

## Auto-revision

No hay placeholders. La formula dinamica x25, el hito de US$500.000 y la meta ampliada de US$1.000.000 tienen roles distintos. La simulacion queda separada de datos reales y su activacion solo persiste texto de politica mediante una accion explicita.

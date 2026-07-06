# Cierre mensual financiero

Fecha: 2026-07-05

## Objetivo

Convertir la revisión mensual actual en una memoria financiera confirmada. Cada mes tendrá un único cierre global que conservará la foto de patrimonio, inversiones, deudas y negocios, además de los flujos derivados de movimientos confirmados. Las distintas secciones mostrarán su historial desde ese mismo cierre, sin pedir registros duplicados.

## Problema actual

La revisión mensual calcula ingresos, gastos, ahorro, inversiones y deuda del mes desde movimientos confirmados. También puede mostrar tendencias reconstruidas por fecha. Sin embargo, los valores editables de patrimonio, cartera y negocios representan el estado actual y reemplazan el dato anterior. Por eso la app puede explicar qué pasó durante el mes, pero no reconstruir con precisión cómo cerró cada área en meses pasados.

## Principios

- Un cierre por usuario y mes es la única fuente histórica para las fotos mensuales.
- La app prepara el cierre; el usuario decide cuándo se vuelve real.
- Un borrador nunca afecta el dashboard ni los historiales confirmados.
- Los movimientos confirmados siguen siendo la fuente de ingresos, gastos, inversiones y deuda del período.
- Los valores de patrimonio, activos, cartera y negocios se copian como snapshot; cerrar un mes no modifica sus fuentes actuales.
- No se crean transacciones nuevas desde el cierre mensual.
- La experiencia debe sentirse como una revisión breve, no como contabilidad de doble entrada.

## Alcance inicial

### Resumen global

El cierre conserva:

- Mes de referencia.
- Ingresos confirmados y sueldo base usado.
- Gastos confirmados.
- Resultado mensual y tasa de ahorro.
- Inversión confirmada durante el mes.
- Presión mensual de deuda nueva y saldo total de deuda al cierre.
- Patrimonio neto al cierre.
- Capital invertido al cierre.
- Número de libertad y progreso porcentual al cierre.
- Nota breve opcional sobre qué cambió o qué se quiere cuidar el mes siguiente.

### Detalle por sección

- Patrimonio: valor estimado, deuda asociada y valor neto de cada activo.
- Inversiones: monto por clase de activo, capital total y distribución porcentual.
- Negocios: ingresos mensuales, costos, resultado, caja, deuda y valor estimado por negocio.

Los detalles quedan guardados dentro del cierre para poder explicar los totales históricos aunque luego cambien o se eliminen elementos de la configuración actual.

### Fuera de alcance

- Presupuestos por categoría.
- Conciliación bancaria.
- Asientos contables o libro mayor.
- Cierres semanales o diarios.
- Edición masiva de meses históricos.
- Importación automática desde bancos o brokers.
- Ajustes retroactivos automáticos cuando cambia una transacción ya confirmada.

## Experiencia de usuario

### Estado del mes

La sección Revisión mostrará uno de estos estados:

1. **En curso:** el mes actual todavía acumula movimientos.
2. **Borrador listo:** la app generó una vista previa revisable.
3. **Cerrado:** existe un snapshot confirmado para ese mes.
4. **Reabierto:** un cierre previo fue devuelto a borrador para corregirse.

### Flujo de cierre

1. La app arma un borrador del mes seleccionado con movimientos reales confirmados y los valores actuales de las secciones incluidas.
2. El usuario revisa un resumen global y puede desplegar Patrimonio, Inversiones y Negocios. Si está cerrando con retraso, puede ajustar valores dentro del borrador sin modificar la configuración actual.
3. La interfaz destaca datos faltantes o inconsistentes, pero no inventa importes.
4. El usuario puede añadir una nota breve.
5. Al pulsar **Cerrar mes**, aparece una confirmación que explica que se guardará una foto histórica y que no se crearán transacciones.
6. Solo después de confirmar se publica el cierre en los historiales.

El borrador puede regenerarse mientras no esté cerrado. La regeneración reemplaza únicamente datos del borrador; nunca cambia movimientos, configuración ni cierres confirmados.

El mes en curso ofrece una vista previa, pero solo puede confirmarse una vez terminado según la zona horaria del usuario. Por defecto, la acción principal será cerrar el mes inmediatamente anterior. Un mes más antiguo también podrá cerrarse, pero deberá mostrar una advertencia y exigir la revisión de patrimonio, inversiones, deudas y negocios, porque los valores actuales pueden no representar aquel cierre.

### Correcciones

Un mes cerrado será de solo lectura. La acción **Reabrir cierre** requerirá confirmación y devolverá ese registro a borrador conservando el snapshot anterior para auditoría. Al volver a cerrarlo se incrementará su versión. La interfaz indicará fecha de cierre, fecha de última modificación y número de versión.

No habrá edición silenciosa ni actualización automática de cierres históricos cuando cambien datos actuales o transacciones pasadas.

### Historial

La Revisión mensual tendrá un selector de mes y una comparación contra el cierre confirmado anterior. Mostrará cambios absolutos y porcentuales para patrimonio, capital invertido, gasto, ahorro y deuda.

Patrimonio, Inversiones y Negocios reutilizarán los cierres confirmados para mostrar una evolución contextual. No tendrán formularios mensuales propios.

## Modelo de datos

Se agregará una tabla privada `monthly_financial_closures` con:

- `id`: UUID.
- `user_id`: propietario autenticado.
- `month_key`: mes en formato `YYYY-MM`.
- `status`: `draft` o `closed`.
- `version`: entero positivo.
- `source_transaction_cutoff`: fecha y hora hasta la que se consideraron movimientos.
- `summary`: JSON tipado con los totales globales.
- `wealth_snapshot`: JSON tipado con activos y deudas.
- `portfolio_snapshot`: JSON tipado con clases y montos.
- `businesses_snapshot`: JSON tipado con el detalle de negocios.
- `note`: texto opcional.
- `closed_at`, `created_at` y `updated_at`.

Habrá una restricción única por `user_id` y `month_key`. La versión pertenece al mismo registro; no se crearán filas paralelas para un mes. Para auditoría, una segunda tabla `monthly_financial_closure_versions` guardará cada snapshot confirmado anterior antes de reabrir o reemplazar un cierre.

Ambas tablas tendrán RLS habilitado y políticas que exijan `auth.uid() = user_id` en lectura y escritura. La migración vivirá en `supabase/migrations` y no contendrá credenciales.

## Cálculos y fuentes

- Ingresos, gastos, inversión y deuda nueva se calculan únicamente con elementos confirmados, `intent === "real"` y no ignorados, filtrados por la fecha del mes.
- El sueldo base mensual se muestra separado de los ingresos extra para evitar una suma opaca.
- El borrador propone el sueldo base configurado, pero permite ajustarlo para ese cierre sin cambiar la configuración general.
- El resultado mensual conserva la fórmula vigente: ingresos menos gastos y presión mensual de deuda.
- El patrimonio y capital invertido usan los valores efectivos que muestra el dashboard al generar el borrador.
- El número de libertad conserva la fórmula `gasto mensual x 12 x 25`.
- El progreso conserva la fórmula `capital actual hacia libertad / número de libertad`.
- Todos los importes persistidos se normalizan a la moneda de análisis vigente y conservan metadatos suficientes para identificar esa moneda.
- El cierre almacena resultados calculados y sus entradas relevantes para que una futura modificación de fórmulas no reescriba la historia.

## Límites temporales

El mes se interpreta en la zona horaria configurada para el usuario; mientras no exista una preferencia, se usará `America/Montevideo`. Las transacciones se incluyen por su fecha financiera, no por la fecha en que fueron confirmadas. El `source_transaction_cutoff` permite advertir si después se modificaron movimientos pertenecientes a un mes cerrado.

## Datos incompletos y errores

- Sin movimientos confirmados, el cierre puede guardar una foto patrimonial, pero la interfaz marcará los flujos como incompletos.
- Sin patrimonio o capital configurado, esos campos se guardan como no disponibles, no como cero implícito.
- Si falla el guardado, el mes permanece en borrador y no aparece en historiales.
- Dos intentos simultáneos de cierre se resuelven mediante la restricción única y una operación atómica.
- Si existen movimientos fechados en un mes cerrado después del cutoff, la app muestra una advertencia y ofrece reabrir; nunca cambia el cierre sola.

## Componentes previstos

- Un dominio de cierre mensual responsable de generar y validar snapshots sin depender de la interfaz.
- Una capa de persistencia Supabase para cargar, guardar, cerrar y reabrir registros bajo RLS.
- Un panel de borrador/cierre dentro de Revisión mensual.
- Un selector y comparación histórica reutilizable.
- Adaptadores de lectura para que Patrimonio, Inversiones y Negocios consuman la misma serie histórica.

La lógica de cálculo no se incluirá directamente en componentes React. La revisión mensual existente seguirá calculando el mes en curso; el nuevo dominio decidirá qué parte se persiste al confirmar.

## Verificación

### Pruebas unitarias

- Filtrado correcto por mes, intención real y estado ignorado.
- Generación de snapshot sin mutar datos fuente.
- Preservación de las fórmulas financieras actuales.
- Tratamiento de datos ausentes distinto de cero.
- Comparaciones entre cierres consecutivos.
- Detección de movimientos posteriores al cutoff.

### Pruebas de persistencia y seguridad

- Un usuario no puede leer ni modificar cierres de otro usuario.
- Solo existe un cierre activo por usuario y mes.
- Cerrar y reabrir preserva versiones anteriores.
- Un fallo transaccional no deja un cierre parcialmente confirmado.

### Pruebas de interfaz

- El borrador no aparece como histórico confirmado.
- La confirmación es explícita antes de cerrar.
- Los estados vacío, incompleto, cerrado y desactualizado son distinguibles sin depender solo del color.
- El flujo funciona con teclado y mantiene foco visible.
- La vista es legible en móvil y escritorio.

## Entrega incremental

1. Persistencia, dominio y cierre global desde Revisión.
2. Selector de meses y comparación con el cierre anterior.
3. Historial contextual en Patrimonio, Inversiones y Negocios.
4. Gráficos anuales cuando existan suficientes cierres reales.

La primera entrega es útil por sí sola y no requiere implementar gráficos ni formularios separados por sección.

## Criterios de aceptación de la primera entrega

- El usuario puede generar, revisar y confirmar un cierre mensual global.
- El mes en curso no puede confirmarse antes de terminar.
- Ningún dato del cierre se considera histórico antes de la confirmación explícita.
- El cierre refleja únicamente movimientos reales confirmados y preserva una foto de los valores editables.
- Existe como máximo un cierre por usuario y mes.
- Un cierre confirmado no cambia por editar configuración o movimientos posteriores.
- El usuario puede reabrirlo con una advertencia clara y queda registro de la versión anterior.
- Los datos privados están protegidos por RLS con `auth.uid() = user_id`.
- La revisión mensual existente continúa funcionando durante la adopción del nuevo cierre.

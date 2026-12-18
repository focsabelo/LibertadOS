# CHANGELOG

## Unreleased

* **Revisión** muestra las pestañas **Mes** y **Movimientos**. En **Mes → Historial mensual** podés consultar y comparar cierres, guardar borradores, cerrar o reabrir un mes y exportar a Excel. Los enlaces a `#revision-cierre` abren el historial desde la vista mensual.

* Al empezar un mes en Uruguay, Supabase guarda los datos del mes anterior y Libertad OS abre el mes actual. El cierre automático se calcula desde esa captura y muestra los pendientes detectados al final del mes. **Revisión → Mes** avisa si confirmás movimientos atrasados y abre el cierre correspondiente. **Actualizar cierre** recalcula el mes y archiva la versión anterior con sus saldos históricos.

* El Dashboard muestra una barra proporcional al avance hacia la meta bajo el título «Camino a la libertad financiera».

* La barra de navegación agrupa «Avanzado» y «Salir» a la derecha con botones del mismo tamaño. Muestra la fecha local y los avisos de carga, guardado y error. En modo oscuro, se distingue de las tarjetas con un gris más claro y un borde propio.

* En Inicio y Revisión, los importes de los movimientos confirmados se distinguen por color según el tipo de movimiento y conservan sus signos y etiquetas.

* Notas distingue obligaciones futuras, saldos y reintegros de gastos confirmables. Luz, agua e internet se reconocen como servicios y los pagos recurrentes conservan la cotización confirmada al cubrir un fijo. Los cambios de importe de una misma factura identificable actualizan su proyección sin borrar pagos.
* Inicio, Revisión y los nuevos cierres descuentan cuotas desde el mes registrado hasta el fin del plazo. Las cuotas sin plazo siguen vigentes. El Excel separa las cuotas anteriores y se conservan los cierres guardados.

* Libertad OS abre en modo oscuro. En **Avanzado → Apariencia** podés elegir Oscuro, Claro o Automático para seguir el tema del sistema. La preferencia se guarda en el dispositivo y se aplica también a Notas, Vida y los gráficos.

* En **Revisión → Mes**, **«Gastos variables»** en **Distribución del ingreso** y en **Ver detalle del cálculo** ahora enlaza directamente a **Notas** (`#notas`), igual que **«Gastos fijos»** enlaza a **Configuración → Gastos fijos**.

* Se rediseña el resumen de **Revisión → Mes** en lenguaje directo para que la cuenta del mes cierre a simple vista: reemplaza la grilla 2×2 por un balance en 3 pasos (**Ingresos** con su origen en Notas o Configuración, **Gastos del mes** sumando gastos en Notas, fijos activos sin anotar y cuotas de deuda con su desglose visible, y **Disponible del mes** antes de invertir), seguido por una franja conectada que muestra **Inversión realizada** y el **Resto sin invertir** (o disponible libre). Se unifica el término **Disponible del mes** en Inicio, en la barra **Distribución del ingreso** y en **Ver detalle del cálculo**, eliminando las etiquetas «Gastos previstos y realizados» y «Margen proyectado».

* Se elimina la subsección **Política → Aumentos** (los enlaces previos `#aumentos` y `#politica-aumentos` redirigen a **Política → Reglas**), manteniendo `Reglas` y `Distribución` en **Política**, la regla escrita `Aumentos 70/20/10` en `Reglas` y la sugerencia de reparto 70/20/10 en **Notas**.

* Se agrega la subsección **Política → Distribución** (`#politica-distribucion`, en Avanzado) para definir porcentajes objetivo de reparto del ingreso mensual (por ejemplo, inversiones, aportes familiares, disfrute o gastos base), guardados automáticamente en Supabase (`investment_rules`) sin modificar cálculos, gastos ni patrimonio. Cuando hay destinos cargados, **Revisión → Mes** muestra el bloque **Reparto objetivo** con los importes equivalentes sobre el ingreso del mes y, para los destinos marcados como «Es inversión», la comparación contra la inversión real del mes.

* Se compacta el Dashboard (Inicio) para facilitar la lectura de un vistazo en escritorio: menor padding, tipografía y espaciado entre bloques, filas compactas para los últimos 3 movimientos, eliminación del desplegable «Ver cálculo del margen» (el detalle sigue en Revisión → Mes), cambio de título «Próximos hitos financieros» a «Metas de ahorro», y formato uniforme con dos decimales y código de moneda explícito (`USD` / `UYU`) en todos los importes del inicio y del listado de movimientos.

* Se elimina Margen como sección independiente de la navegación principal (los enlaces previos `#margen` y `#revision-margen` redirigen a Revisión → Mes) y se rediseña Revisión → Mes con una grilla 2×2 neutra (`Ingresos`, `Gastos previstos y realizados`, `Margen proyectado` antes de invertir —con `Resto sin invertir` cuando ya hay inversión en el mes— e `Inversión realizada`), `Distribución del ingreso` con barra apilada y filas alineadas en USD y porcentaje (con enlace directo a Gastos fijos), `Clasificación de gastos` con barra de esenciales y no esenciales, alertas solo ante desviaciones relevantes (déficit, egresos sin ingreso o presión de deuda desde 20%) y dos desplegables al pie (`Ver detalle del cálculo` y `Evolución y comparación histórica`, visible también cuando hay historial previo). Se quitan los indicadores duplicados, los estados genéricos, las recomendaciones repetitivas y el gráfico redundante de puente, dejando los saldos de efectivo y banco únicamente en Patrimonio.

* Se elimina la subsección Semana de Revisión (los enlaces previos `#semana` y `#revision-semana` redirigen a Revisión → Mes) sin borrar los registros históricos guardados en Supabase.

* En Revisión → Mes, Compras grandes y Compras con impulso dejan de mostrarse como indicadores permanentes en la fila secundaria y pasan a un bloque integrado de Análisis de gastos que solo aparece cuando hay al menos una compra de ese tipo en el mes.

* Notas permite confirmar ingresos reales de sueldo o salario, y Revisión y los nuevos borradores de Cierre pasan a usar los ingresos confirmados en Notas cuando existen (dejando el sueldo de Configuración solo como respaldo opcional) para evitar duplicaciones con Margen mensual. Además, Margen mensual explica que mide el resto del mes antes de invertir, incluye gastos con `monthlyMarginImpact` sin omitirlos y unifica su color entre Inicio y Margen (verde positivo, rojo negativo, neutro en cero).

* El próximo hito financiero ahora se puede editar directamente desde Inicio (nombre, base de cálculo, objetivo y valor actual en hitos manuales o de propiedades, con opción de restaurar el predeterminado), guardado en tu configuración de Supabase y sincronizado con Roadmap.

* En Inicio, el monto de Margen mensual se muestra en verde cuando es positivo, en rojo cuando es negativo y en tono neutro en cero; además, el título «Gastos fijos» del desglose del margen enlaza a Configuración → Gastos fijos.

* Inicio limita Últimos movimientos a los 3 registros confirmados más recientes y agrega el enlace «Ver todos», que abre la nueva subsección Movimientos dentro de Revisión con el listado completo en su moneda original.

* Inicio suma un bloque simple de Próximos hitos financieros con el siguiente objetivo pendiente del Roadmap (título, porcentaje, barra de progreso y actual / objetivo).

* Revisión y los nuevos borradores de Cierre suman los gastos fijos que todavía no tienen un pago recurrente equivalente en Notas. El subtotal queda visible y se guarda con el cierre y el Excel. Los fijos de meses anteriores se pueden ajustar en el borrador.

* Inicio y Margen muestran qué ingresos se suman, qué gastos y cuotas se restan y cómo se obtiene el margen disponible. El desglose distingue el sueldo de referencia cuando el cálculo usa ingresos de Notas.

* El avance hacia la libertad se mide únicamente sobre el capital invertido y productivo. El inicio, los cierres y el Excel muestran el patrimonio neto como monto en dólares.

* El inicio separa patrimonio, margen mensual y avance hacia la meta. Agrega accesos directos a Notas, Patrimonio, Revisión y Libertad, y muestra los movimientos confirmados recientes en su moneda original con sus centavos.

* El patrimonio se calcula desde los activos registrados, la cartera y las deudas personales. El resultado mensual queda en Revisión. Los saldos bancarios y de efectivo se actualizan manualmente, y el cierre puede registrar patrimonio negativo sin modificar los saldos actuales.

* El tablero, Libertad, el cierre mensual y el Excel separan el progreso hacia la libertad (capital invertido) del progreso patrimonial (patrimonio neto). Ambos usan la misma meta. Inversiones muestra la meta calculada según el gasto deseado. Los cierres anteriores conservan sus importes originales.

* Notas conserva las correcciones e ítems ignorados al recargar borradores o actualizar la cotización. Las ediciones rápidas de una nota confirmada mantienen el estado pendiente de reconfirmación.
* El parser distingue fechas, horas y porcentajes de los importes, reconoce negaciones e intenciones en listas y procesa montos con varios separadores de miles en Notas y Gastos fijos.
* Los movimientos sin conversión a USD quedan bloqueados para confirmar. El tablero avisa qué monedas excluyó de sus cálculos y conserva los registros para revisarlos.
* La proyección mensual cuenta una sola vez los gastos recurrentes con el mismo texto, categoría, moneda e importe en meses distintos. El historial conserva todos los pagos.
* El cierre mensual convierte la deuda a USD y excluye deudas posteriores al mes. El Excel respeta la fecha de corte y avisa si los movimientos disponibles difieren del resumen.

* Las metas de la Rueda de la vida con fecha objetivo en 2026 ahora tambien aparecen sumadas a la lista de Metas 2026, con su familia o subarea y la posibilidad de marcarlas como cumplidas desde ahi.

* La categoria de inversion Bitcoin pasa a llamarse Cripto en toda la app: el parser detecta cripto, crypto y altcoins ademas de BTC, la cartera objetivo y la Politica usan la nueva clase de activo, y los datos guardados con la categoria anterior se migran sin perder objetivos, reglas ni movimientos.

* Libertad agrega una seccion de Trayectorias financieras posibles, separada del Roadmap y la Politica: la primera alternativa simula acumular US$450.000 invertidos, distribuir 60% en ETFs de distribucion, 15% en otras inversiones y 25% en el sector inmobiliario, y vivir de un rendimiento anual editable que comienza en 5%.

* Inversiones agrega una subseccion Bolsa para registrar manualmente ETFs y acciones en USD, ver valor actual, costo, ganancia o perdida, rendimiento, composicion en una dona, peso por posicion y distribucion regional, con persistencia privada y sin alterar automaticamente el patrimonio.

* Corrige la sincronizacion de las compras pendientes de Apple Pay al volver a Libertad OS, para que el recordatorio aparezca en Notas sin recargar manualmente la app.

* El cierre mensual identifica el mes y el año directamente en el título para evitar confundirlo con el período actual.
* El Excel del cierre mensual abre con un resumen compacto de lo que entró, lo que salió, el resultado y la tasa de ahorro, seguido por el detalle financiero, los movimientos y la revisión de impulsos.
* Cada regla de Politica puede eliminarse desde su modo de edicion, con confirmacion y sin afectar las demas reglas.
* Política, Libertad, Revisión y Configuración incorporan navegación interna para mostrar una tarea por vez y evitar páginas excesivamente largas, mientras los módulos de una sola función conservan su estructura directa.
* Vida agrega la subsección Hijo con diez criterios privados y editables de preparación, opciones para agregar o eliminar puntos, progreso manual y un umbral que solo se completa cuando todos los checks están en verde, sin alterar datos ni cálculos financieros.
* Corrige el empaquetado de las Edge Functions de Apple Pay para que Supabase pueda desplegarlas sin confundir el modulo de notas con su directorio interno.
* Libertad OS recibe una sola solicitud del Atajo al pagar con Apple Pay, crea una compra pendiente privada y la recuerda cada dos horas entre las 08:00 y las 00:00 hasta confirmar su gasto en una nota vinculada.
* Libertad OS agrega notificaciones Web Push reales para iPhone y Android: recuerda movimientos sin categorizar, vencimientos de gastos fijos, el aporte del dia 10, metas de ahorro, datos con 30 dias sin revision y la revision trimestral de cartera; agrupa avisos privados a las 12:00 de Uruguay y repite cada 2 dias solo mientras la accion siga pendiente.
* Libertad mantiene el numero dinamico por gasto como meta principal, presenta US$1M como meta ampliada y agrega un simulador de retiro parcial desde US$500K que usa capital invertido, separa la reinversion laboral y solo persiste mediante activacion explicita como regla de Politica.
* Notas explica el impacto en libertad desde un icono de informacion accesible por mouse, teclado o toque, con la formula y un ejemplo usando el movimiento detectado.
* Notas abre una captura nueva y vacia despues de confirmar, sin borrar el texto ni los movimientos de la nota confirmada.
* La cartera objetivo reparte por igual el tramo indexado entre ETF USA, ETF Europa y Mercados Emergentes, con 25% para cada uno, y migra la distribucion predeterminada anterior sin alterar carteras personalizadas.
* Politica permite editar cada regla directamente desde su tarjeta de Cumplimiento, agregar reglas propias y eliminarlas sin mantener un editor largo al final de la seccion.
* Los campos de la regla editable en Politica respetan el ancho de su tarjeta y ya no se superponen con la distribucion simulada.
* Politica de inversion elimina la tolerancia al desbalance y deja de generar alertas basadas en ese parametro, sin modificar los objetivos ni los montos de la cartera.
* El cierre mensual permite exportar un Excel con resumen, movimientos confirmados e impulsos revisables, sin exponer categorias internas y preservando el texto original de cada nota.
* El cierre mensual muestra un estado vacio cuando el mes no tiene movimientos confirmados ni un cierre guardado, con opcion de carga manual.
* La tasa de ahorro deja de mostrarse en Revision, Margen y Semana; los calculos internos se conservan para evaluar estados financieros.
* El cierre mensual mantiene sus cifras visibles y agrupa la revision del borrador, sus acciones y el detalle historico bajo demanda.
* Revision mensual compacta resultado, ingresos, gastos y ahorro; mantiene el flujo visible y agrupa evolucion y comparacion bajo demanda.
* Notas reduce encabezados, resumenes duplicados y altura permanente; en movil separa lista, editor y detectados, limita Clave/Impulsivo a gastos y calcula en USD una sugerencia base del 20% para ingresos.
* Notas permite confirmar inversiones reales con un destino estandar o personalizado, bloquea aportes sin destino y los atribuye a la revision mensual y a la inversion correspondiente sin duplicar el historial del bot.
* El encabezado global reduce su altura, mantiene accesos principales visibles y agrupa Configuracion y las herramientas secundarias en un menu accesible llamado Avanzado.
* Vida permite cambiar directamente el area seleccionada desde el editor de estado y vision, con opciones agrupadas por Relaciones, Trabajo y Salud, y alinea los tres controles con proporciones mas equilibradas.
* Inversiones pliega la operativa detallada del bot sin ocultar sus cifras clave, Vida muestra un unico editor para el area seleccionada y Negocios propios resume cada ficha hasta que el usuario decide editarla.
* Los iconos de la app, Apple y navegador usan la nueva identidad visual sobre fondo blanco.
* Optimizacion interna divide los modulos secundarios en chunks independientes, extrae navegacion y autosave del dashboard, limita lint al codigo del proyecto y usa solo variables Supabase `NEXT_PUBLIC_*`, sin cambiar formulas, datos ni interfaz.
* La aplicacion incorpora el nuevo logo de Libertad OS en el acceso privado y los iconos de app/navegador; el encabezado principal queda solo tipografico.
* La aplicacion carga bajo demanda los modulos secundarios, evita consultas duplicadas y difiere brevemente el analisis de Notas para mantener fluida la escritura sin cambiar confirmaciones, formulas ni datos guardados.
* Revision elimina el encabezado introductorio, muestra el mes actual en el bloque mensual, quita Accion principal y ubica la comparacion contra el mes anterior junto a Cierre operativo, sin recuperar el panel dedicado de inflacion del estilo de vida.
* Notas reconoce `gane` y `cobre` sin referencia a sueldo como ingresos extra reales, evita marcar ingresos como impulsivos y permite corregir manualmente esa marca antes de confirmar.
* Revision muestra el cierre mensual antes de la ejecucion semanal.
* Notas deja de mostrar la confianza tecnica del parser en los datos detectados.
* La lista de Notas reemplaza el texto repetido y los contadores tecnicos por el mes y ano de los movimientos.
* Notas ordena la lista por fecha de los movimientos, de la mas reciente a la mas antigua, usando la ultima edicion solo para desempatar.
* Notas vuelve a abrir analisis confirmados guardados con el esquema anterior sin fallar, y el layout tolera atributos inyectados por extensiones antes de la hidratacion.
* Vida suma un bloque separado de Metas 2026 con seis objetivos personales confirmados, check manual de En proceso/Cumplida y progreso editable de USD 2.000 sobre USD 5.000 para el bot de MS, sin alterar inversiones reales.
* Vida agrega una rueda híbrida para Relaciones, Trabajo y Salud, con evaluación manual obligatoria, visión por subárea y metas simples agrupadas por familia, persistidas en Supabase sin afectar cálculos financieros.
* Notas muestra una fecha comun para los movimientos, la usa como referencia estable del parser y exige reconfirmacion segura cuando cambia en una nota confirmada.
* Revision agrega un cierre mensual confirmado con borrador editable, foto historica de patrimonio, inversiones y negocios, comparacion contra el cierre anterior, reapertura versionada y persistencia Supabase protegida por RLS.
* Negocios propios separa visualmente el grafico de cada negocio con una escala comun y retira Horas mes de las fichas sin borrar el dato historico.
* Negocios propios compara ingresos, costos y ganancia o perdida mensual por negocio con barras horizontales y un resultado total reconciliado.
* Revision elimina la seccion Senales del mes para mantener el cierre mensual mas directo.
* Revision reemplaza la grafica de tres lineas por filas mensuales que muestran cuanto entro, cuanto salio y si sobro o falto dinero, manteniendo los mismos datos confirmados.
* Dashboard elimina el panel de Proximos pasos y deja Patrimonio actual como bloque principal de ancho completo.
* Configuracion muestra los gastos fijos activos agrupados por categoria en USD y avisa cuando una moneda no puede convertirse sin inventar equivalencias.
* Revision mensual suma un grafico puente desde ingreso hacia gastos, deuda y resultado, manteniendo la inversion como dato separado para no descontarla dos veces.
* Palancas incorpora un donut de gasto mensual que mantiene visibles vivienda, transporte y comida y agrupa el resto sin alterar el numero de libertad.
* El historial del bot suma un grafico mensual con barras de resultado positivo o negativo y una linea de capital operativo, manteniendo la tabla editable como fuente de detalle.
* Margen muestra como el ingreso operativo se distribuye entre gastos fijos, variables, deuda y margen libre, y hace visible el deficit cuando los egresos superan el ingreso.
* Inversiones compara visualmente la asignacion actual con la objetivo, conserva clases sin capital y hace explicitos los porcentajes sin asignar o excedidos.
* La navegacion elimina las secciones dedicadas Decisiones y Deuda; las alertas de deuda ahora llevan a Margen sin alterar calculos ni datos confirmados.
* Dashboard prioriza patrimonio actual, capital de inversiones y margen, muestra los ultimos movimientos confirmados como Actividad real y lleva el objetivo completo a la seccion avanzada Libertad.
* Roadmap muestra las proximas 7 etapas a 15 anos: Bot 10K, Bot 50K, primera casa Section 8, 3 propiedades, 5 propiedades, US$500K de patrimonio y US$1M + cash flow, con barras, estados bloqueado/en progreso/habilitado/completado, condiciones, riesgos y regla de lectura.
* Roadmap separa Bot 10K en US$10.000 de capital operativo y US$2.000 de costo del bot, usando capital operativo confirmado para el progreso real.
* Notas convierte a USD el impacto real en libertad de gastos UYU antes de sumarlo en el resumen, y muestra UYU de forma explicita en el detalle detectado.
* Negocios propios deja de ser placeholder y suma fichas editables con flujo, caja, capital, retiros, reinversion, deuda, valoracion prudente y persistencia en settings.
* Inversiones permite quitar activos base de la asignacion y restaurarlos luego desde la misma seccion.
* Inversiones permite agregar, editar y quitar inversiones personalizadas con objetivo y valor actual dentro de la cartera.
* Las inversiones personalizadas usan la misma estructura visual que los activos base.
* Bot especulacion confirma el aporte real por cada mes, separado del resultado mensual.
* Bot especulacion muestra el capital inicial como metrica junto al capital aportado y operativo.
* La navegacion avanzada renombra Cartera como Inversiones y agrega la seccion Negocios propios para separar activos operativos de inversiones.
* Roadmap reemplaza la secuencia anterior por Bot 10K, Bot 50K, primera casa Section 8, 3 propiedades, 5 propiedades, US$500K de patrimonio y US$1M + cash flow.
* Las vistas laterales de Notas cuentan/listan gastos, ingresos y compras grandes desde los datos detectados, y el panel detectado ya no muestra el campo Categoria.
* Notas queda enfocada en gastos, compras grandes e ingresos extra ya ocurridos; inversiones, deudas, ahorros y decisiones dejan de aparecer como opciones guardables desde ese flujo.
* Gastos fijos interpreta `$` como UYU por defecto para reflejar el uso local en Uruguay; `USD`, `US$` y `U$S` siguen siendo dolares.
* Bot Opera24hs arranca sin capital, aportes ni meses ficticios hasta que el usuario lo configure explicitamente.
* Regresiones actualizadas para cubrir navegacion principal de Revision, moneda local en gastos fijos y defaults vacios del bot.
* Revision pasa a la navegacion principal y Avanzado queda ordenado desde Decisiones hacia Politica, Cartera, Deuda, Palancas y Roadmap.
* El patrimonio actual separa activos patrimoniales, capital de inversiones y movimientos confirmados, sin dejar que una cartera derivada borre el patrimonio no invertido.
* Patrimonio actual usa ganancia o perdida confirmada del mes, no una resta genérica de deudas confirmadas, para reflejar si ingresos superaron gastos o al reves.
* Patrimonio actual ya no resta gastos sueltos cuando no hay ingreso confirmado del mes; esos gastos quedan en Revisión/Margen hasta que exista un cierre comparable.
* Datos base renombra el ingreso mensual como `Sueldo mensual confirmado`; ese sueldo alimenta el cierre mensual y Notas queda para gastos e ingresos extra.
* El progreso hacia libertad financiera usa capital de inversiones derivado desde la cartera cuando existe, evitando editar capital invertido manualmente.
* Configuracion elimina el campo editable de patrimonio manual para evitar que datos viejos fijen el patrimonio actual.
* Configuracion suma una lista editable de activos patrimoniales con valor, deuda asociada y marca de activo productivo para calcular patrimonio y capital de inversiones.
* El patrimonio manual heredado se migra a un activo visible llamado `Patrimonio manual heredado` cuando no hay activos cargados, evitando valores ocultos como fuente del dashboard.
* La UI renombra la cartera y sus montos visibles: `Cartera de inversiones`, `Valor actual` y `Capital de inversiones`.
* Cartera de inversiones oculta el desbalance detallado de la vista principal y mantiene una lectura mas simple de actual vs objetivo.
* Notas guarda ediciones con debounce y cola para evitar descartar cambios mientras otra escritura sigue en curso.
* Los borradores cargados conservan la fecha de ultima edicion como referencia para frases relativas como "ayer".

## v2.3.4 - Estilo Sin Seccion Dedicada

* La navegacion avanzada elimina Estilo como seccion dedicada.
* La regla editable de aumentos e ingresos extra se integra dentro de Politica.
* La lectura de inflacion del estilo de vida se integra dentro de Revision.
* Los enlaces antiguos `#aumentos` redirigen a `#politica` y `#estilo` redirige a `#revision`.
* Las tarjetas de capital invertido muestran siempre un valor numerico, incluso cuando es cero.

## v2.3.3 - Palancas FIRE con Gastos Fijos

* Palancas FIRE ahora incluye gastos fijos activos en la lectura mensual, anual y x25.
* Vivienda, transporte y comida de gastos fijos activos aparecen en categorias criticas, evitando duplicar un fijo si ya existe una transaccion recurrente confirmada equivalente.
* La UI reemplaza etiquetas FIRE crudas por explicaciones breves del numero de libertad financiera.
* Las etiquetas visibles priorizan "numero de libertad financiera" y dejan x25 como formula explicativa para evitar confusion.
* Palancas aclara que la cifra derivada de gastos confirmados es impacto sobre el numero de libertad, no una meta separada.
* El progreso hacia libertad financiera ahora se calcula contra capital invertido/productivo, separandolo del patrimonio neto total.
* Agregada regresion para que transporte fijo activo impacte Palancas FIRE.

## v2.3.2 - Money, Deuda Modular y Confianza del Parser

* Gastos fijos mensuales ahora resumen totales con `Money`, incluyendo equivalente USD y estado de conversion.
* La cartera objetivo usa `Money` en movimientos confirmados de inversion para evitar sumar pesos como dolares.
* Las formulas de deuda finita se extraen a `src/lib/debt-finance.ts` y se reexportan desde `finance.ts`.
* El parser agrega `confidence` por item detectado: alta, media o baja segun extraccion, intencion, categoria y certeza de deuda.
* La UI de notas muestra la confianza de cada item detectado antes de confirmar.
* Agregadas regresiones para Money en gastos fijos, Money en cartera, formulas de deuda y confianza del parser.

## v2.3.1 - Confiabilidad de Margen, Fechas, Cartera y Deuda

* Margen financiero evita duplicar un gasto fijo cuando el pago recurrente confirmado coincide con un gasto fijo activo.
* Fechas relativas y cortes mensuales usan la fecha local en vez de cortar por UTC serializado.
* Cartera objetivo pasa a calcular el actual como snapshot base + movimientos confirmados, sin elegir entre manual o derivado.
* La UI de cartera renombra el monto editable como snapshot base y muestra si el actual viene de snapshot, movimientos o ambos.
* La deuda detectada expone incertidumbre completa, parcial o insuficiente segun datos disponibles de cuota, plazo, principal y tasa.
* Agregadas regresiones para doble conteo, timezone local, snapshot + movimientos e incertidumbre de deuda.

## v2.3.0 - Money Type

* Bot Opera24hs pasa a mostrarse como `Bot especulacion (trading algoritmico)` y cuenta como clase editable dentro de la cartera objetivo.
* La cartera objetivo incorpora el capital asignado al bot como porcentaje junto a ETF USA, ETF Europa, emergentes, oro, Bitcoin e inmuebles.
* Las notas de inversion que mencionan `botopera24hs` o trading algoritmico se clasifican como `bot_especulacion`.
* Agregado el contrato `Money` con `amount`, `currency`, `usdAmount` y `conversionStatus`.
* El parser adjunta `money` a cada item detectado para distinguir conversiones exactas, fallback y faltantes.
* Las transacciones confirmadas reconstruyen `money` al cargarse desde Supabase.
* Los calculos financieros criticos consumen `Money` para evitar conversiones silenciosas a cero.
* Agregadas regresiones dedicadas para conversion exacta, fallback UYU y conversion faltante.
* La Politica Personal incorpora reglas de conducta basadas en la filosofia de inversion: automatizacion, indices primero, aumentos 70/20/10 y revision semanal.
* Los defaults de BTC, oro, acciones individuales e inmuebles ahora reflejan mejor el plan personal y mantienen la friccion antes de decisiones impulsivas.
* La ejecucion semanal queda integrada dentro de Revision para unir semana actual y cierre mensual en una sola superficie.

## v2.2.1 - Correccion Matematica Fase 1

* Corregida la lectura de montos con puntos y comas para evitar capturas truncadas como `USD 1.50` o `UYU 1.500`.
* Los gastos confirmados ahora reducen el patrimonio efectivo.
* Las inversiones confirmadas ahora aumentan capital invertido sin crear patrimonio neto artificial.
* Los montos UYU sin conversion guardada usan una cotizacion fallback en vez de desaparecer como cero.

## v2.2.0 - Revision Mensual

* Nueva seccion Revision para cerrar el mes con ingresos, gastos, tasa de ahorro, inversion, deuda, compras grandes y accion principal.
* Analizador `analyzeMonthlyReview` agregado sobre movimientos reales confirmados del mes.
* Estados mensuales: fuerte, correcto, debil y alerta, sin juicios ni cambios automaticos en dashboard, patrimonio, cartera, deuda o roadmap.
* La navegacion avanzada expone Revision y el dashboard puede sugerir cerrar el mes cuando hay alerta.
* Regresiones agregadas para mes fuerte, mes de alerta y mes sin datos confirmados.

## v2.1.0 - Reglas de Aumentos e Ingresos Extra

* Nueva seccion Aumentos para aplicar una regla editable 70/20/10 sobre aumentos confirmados.
* El analizador reutiliza ingresos y gastos confirmados para separar aumento, gasto absorbido y margen capturado.
* La vista muestra inversion sugerida, mejora de vida, gusto personal e impacto FIRE simulado.
* Las sugerencias no crean movimientos reales ni modifican patrimonio, cartera, deuda o roadmap sin confirmacion manual.

## v2.0.9 - Navegacion avanzada

* Avanzado ya no muestra la seccion Macro.

## v1.9.0 - Politica Personal de Inversion

* Nueva seccion Politica para revisar reglas de inversion antes de actuar.
* La politica existente de cartera ahora muestra cumplimiento, advertencias y accion principal.
* Reglas nuevas para subidas fuertes, no tocar el plan, ultima revision y friccion de cambios.
* Modo Decision muestra advertencias de politica para inversiones, BTC, oro, inmuebles y decisiones con impulso/FOMO.
* Cartera conserva asignacion objetivo y deriva advertencias desde la politica sin crear movimientos reales.

## v2.0.8 - Equivalente USD en gastos fijos

* Total de gastos fijos mensuales muestra el equivalente USD cuando hay gastos activos en UYU y cotizacion disponible.
* Margen financiero destaca el margen estimado cuando hay ingreso mensual fijo estimado cargado en configuracion.
* Margen disponible usa ingreso fijo estimado como fallback cuando todavia no hay ingreso confirmado del mes, sin sumar ambos.
* Margen disponible positivo se muestra en verde aunque el estado general siga fragil por deuda.
* Configuracion renombra el ingreso fijo estimado como ingreso base mensual para aclarar que alimenta el margen operativo.

## v2.0.7 - Gastos fijos UYU en margen

* Margen financiero convierte gastos fijos UYU activos a USD para que vivienda, transporte, comida y otros esenciales impacten el margen y la lectura de esenciales.

## v2.0.6 - Ingreso fijo estimado

* Datos base agrega ingreso mensual fijo estimado como supuesto separado del ingreso confirmado.
* Margen financiero muestra ingreso fijo estimado y margen estimado sin contarlos como movimientos reales.
* Aporte mensual aclara que representa lo que se planea invertir o separar, no el salario.

## v2.0.5 - Equivalencia USD para notas UYU

* Las notas consultan la cotizacion diaria USD/UYU de DolarAPI Uruguay.
* Los items detectados en UYU muestran y guardan una equivalencia informativa en USD con tasa, fecha y fuente.
* Margen financiero y resumenes en USD usan la equivalencia USD de movimientos UYU confirmados en vez de sumar pesos como dolares.
* Nueva migracion Supabase para persistir la equivalencia USD en transacciones confirmadas.
* Si la cotizacion no esta disponible, la captura y confirmacion de notas siguen funcionando sin bloquearse.

## v1.8.0 - Modo Decision MVP

* Nueva pantalla Decisiones para evaluar una decision antes de ejecutarla.
* Entrada en lenguaje natural con deteccion basica de tipo, monto, moneda, cuotas, deuda/interes, categoria, intent, negacion y senales emocionales.
* Lectura simulada de impacto mensual, impacto FIRE e impacto roadmap sin tocar datos confirmados.
* Riesgo bajo, medio, alto o sin datos explicado con factores visibles simples.
* Datos faltantes, checklist anti-error y acciones seguras: esperar 48 horas, guardar intencion local, convertir en borrador local, pedir mas datos o descartar.
* Sin persistencia Supabase nueva, sin confirmacion real y sin cambios en formulas centrales.

## v2.0.4 - Notas en moneda local y patrimonio

* Las notas nuevas usan UYU como moneda base y permiten elegir moneda por nota.
* El parser respeta la moneda elegida cuando el texto no trae USD/UYU explicito.
* Los gastos confirmados desde notas ya no reducen el patrimonio efectivo del dashboard.
* Datos base ya no muestra placeholders numericos de ejemplo.
* Gastos fijos renombra el total a "Total gastos fijos mensuales".
* Migracion Supabase para guardar la moneda de cada nota.

## v2.0.3 - Fase 1C de claridad operativa

* Navegación principal reducida a tabs compactos: Dashboard, Notas, Margen y Configuración.
* Decisiones, Cartera, Deuda, Palancas, Estilo, Semana, Roadmap y Macro pasan a una fila secundaria avanzada.
* Dashboard enfocado en libertad financiera, margen mensual, patrimonio/capital, próximos pasos y captura rápida.
* Header más bajo, con menos borde, menos cajas y navegación secundaria más liviana.

## v2.0.2 - Fase 1B de estabilidad

* Cuentas nuevas ahora arrancan sin patrimonio, capital invertido, gasto mensual ni aporte mensual de ejemplo como datos activos.
* Dashboard con estado vacio guiado para cargar datos base o confirmar la primera nota.
* Errores de persistencia Supabase mas accionables cuando faltan tablas o funciones RPC.
* README actualizado con setup Supabase, variables de entorno, migraciones y flujo de despliegue.

## v2.0.1 - Estabilidad de confirmacion de notas

* Confirmacion de notas movida a una operacion Supabase atomica: nota y transacciones se guardan juntas o no se confirma nada.
* El dashboard ya no se actualiza con transacciones confirmadas hasta que la persistencia termina correctamente.
* Edicion de notas ya confirmadas limpia transacciones persistidas y marca reconfirmacion pendiente en una operacion atomica.
* Error accionable cuando Supabase no puede confirmar o guardar la reconfirmacion.

## v1.0.0

* Dashboard FIRE x25.
* Notas financieras.
* Parser de gastos, ingresos, inversiones y deudas.
* Confirmación manual antes de guardar movimientos.
* Separación entre notas y transacciones.

## v1.1.0

* Edición segura de notas.
* Borrado seguro de notas.
* Eliminación de transacciones asociadas.
* Prevención de datos huérfanos.
* Reconfirmación tras editar.

## v1.2.0

* Panel Palancas FIRE.
* Número FIRE derivado.
* Gasto mensual y anual.
* Categorías vivienda, transporte y comida.
* Escenarios de reducción de gasto.
* Regla 70/20/10.
* Sugerencia de inversion automatica.

## v1.3.0

* Implementacion inicial del filtro anti-error para compras grandes, deuda, cuotas y financiacion.
* Deteccion inicial de riesgo bajo, medio y alto en decisiones financieras importantes.
* Deteccion inicial de enemigos financieros como FOMO, impulso, estatus, comparacion y consumo emocional.
* Confirmacion segura preservada: compras futuras, ideas y negaciones no se guardan como gastos reales.

## v1.3.1 - Correccion y estabilizacion

* Impacto FIRE potencial en compras futuras, intenciones y decisiones con monto.
* Negaciones sin monto clasificadas como no realizadas.
* Tests minimos del parser para cubrir gastos, ingresos, intenciones, negaciones, deuda, cuotas y enemigos financieros.
* Copy de confirmacion aclarado: los movimientos solo entran al dashboard con confirmacion.
* Ajustes mobile de touch targets en botones y controles criticos.

## v1.4.0 - Detector de Inflacion del Estilo de Vida

* Panel de inflacion del estilo de vida en el dashboard.
* Comparacion de ingresos, gastos, ahorro estimado y tasa de ahorro contra el mes anterior.
* Riesgo bajo, medio, alto o sin datos usando solo transacciones confirmadas.
* Calculo del porcentaje del aumento de ingreso absorbido por nuevos gastos.
* Senales para gasto que acompana ingresos, caida de tasa de ahorro, compras grandes recientes y gastos criticos.
* Recomendaciones conectadas con Palancas FIRE, regla 70/20/10, compras grandes y vivienda/transporte/comida.
* Tests de la logica de inflacion del estilo de vida, incluyendo intenciones y sugerencias no confirmadas fuera del conteo real.

## v1.5.0 - Deuda Real / TAE

* Modelo minimo `DebtAnalysis` para deuda real, compras en cuotas, tarjeta, prestamos, hipotecas, auto y pago minimo.
* Calculo de cuota mensual, costo total, intereses, costo anual, TAE estimada, impacto FIRE y presion sobre margen mensual.
* Parser ampliado para distinguir deuda real, intencion, negacion, gasto con tarjeta, compra en cuotas, financiacion y pago minimo.
* "12 cuotas de 200" aislado queda como analisis potencial y no se puede confirmar sin verbo real.
* Tarjeta de credito no asume cuotas ni intereses si no hay datos explicitos.
* Bloque "Costo real de deuda" en datos detectados, con campos faltantes visibles.
* Panel "Carga de deuda confirmada" en el dashboard usando solo movimientos confirmados.
* Prevencion de doble conteo: el dashboard mensual/FIRE usa cuota mensual cuando existe, y costo total queda separado.
* Tests de parser y carga de deuda para intenciones, negaciones, cuotas, tarjeta, hipoteca, auto y prestamos.

## v1.6.0 - Cartera Objetivo

* Panel de cartera objetivo en el dashboard.
* Clases de activo: ETF USA, ETF Europa, Emergentes, Oro, Bitcoin y Bienes raices.
* Objetivos editables con advertencia cuando no suman 100%.
* Montos actuales manuales o derivados de inversiones confirmadas compatibles.
* Desbalance absoluto, desbalance porcentual y estado por clase: sobrepeso, bajo peso o alineado.
* Inversiones no confirmadas, intenciones, pensamientos, negaciones y simulaciones fuera de la cartera actual.
* Visualizacion sobria de objetivo vs actual sin recomendacion financiera.

## v1.6.1 - Navegacion y Captura Premium

* Navegacion interna por secciones: Dashboard, Notas, Decisiones, Cartera, Deuda, Roadmap, Macro y Config.
* Dashboard convertido en vista principal resumida con atencion actual y accion semanal.
* Notas, cartera, deuda y configuracion separadas como vistas dedicadas.
* Pantallas reservadas para decisiones, roadmap y macro sin mezclar datos reales con simulaciones.
* Vista de notas ampliada con editor de captura mas alto y estructura lateral mas espaciosa.
* Correccion de IDs duplicados al navegar por hash entre secciones.
* Verificacion visual desktop/mobile sin overflow horizontal.

## v1.7.0 - Roadmap Patrimonial

* Modelo `WealthMilestone` para hitos patrimoniales basados en capital invertido o patrimonio neto.
* Calculo de progreso, distancia en dolares, porcentaje completado y meses estimados por hito.
* Separacion entre progreso real y simulacion de mayor aporte mensual.
* Hitos iniciales: Bot 10K, Bot 50K, primera casa Section 8, 3 propiedades, 5 propiedades, US$500K de patrimonio y US$1M + cash flow.
* Pantalla dedicada de Roadmap con proximo hito prioritario, lista de hitos y supuesto editable de aporte simulado.
* Impacto de gastos confirmados expresado como retraso aproximado en meses sobre el hito.
* Tests de calculo para siguiente hito, hitos alcanzados y simulacion de mayor aporte.

## v1.8.0 - Persistencia Segura Supabase

* Autenticacion simple con Supabase Auth antes de mostrar datos privados.
* Persistencia Supabase para datos base, cartera objetivo, Bot Opera24hs, reglas, notas y transacciones confirmadas.
* Migracion SQL con RLS por usuario y `updated_at` automatico.
* Convencion Next `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` para la anon key publica.
* Confirmacion manual preservada: los datos detectados en notas no crean transacciones hasta confirmar.

## v1.8.1 - Auth y Persistencia Privada

* Acceso al dashboard y notas bloqueado por sesion real de Supabase Auth.
* Se evita guardar automaticamente datos default de dashboard, cartera y bot al cargar una cuenta vacia.
* Se evita crear una nota vacia en Supabase solo por abrir el modulo de notas.

## v1.9.0 - Gastos Fijos Mensuales

* Seccion "Gastos fijos mensuales" dentro de Configuracion.
* Captura en texto simple con conversion a registros estructurados editables.
* CRUD Supabase para crear, editar, eliminar y activar/desactivar gastos fijos por usuario.
* Total mensual informativo de gastos activos, separado de las formulas del dashboard.
* Migracion `fixed_monthly_expenses` con RLS por usuario.

## v1.9.1 - Estabilidad de Gastos Fijos

* Los eventos de refresco de sesion de Supabase ya no vacian la lista de gastos fijos al cambiar de pestana del navegador.
* Regresion automatizada para preservar datos privados en memoria cuando el usuario autenticado no cambia.

## v1.9.2 - Configuracion Operativa

* Configuracion usa una cabecera compacta sin repetir el hero principal.
* Se quitaron de Configuracion las tarjetas introductorias y las metricas de atencion semanal.
* Datos base y gastos fijos mensuales quedan como el nucleo operativo de la pantalla.
* Gastos fijos siguen siendo informativos y no modifican las formulas ni el dashboard principal.

## v1.9.3 - Layout global consistente

* Header global unificado para todas las secciones, incluida Configuracion.
* Eliminadas las tarjetas informativas del header para reducir altura y ruido visual.

## v1.10.0 - Sistema Semanal de Ejecucion

* Nueva seccion Semana con checklist operativo por semana.
* Score sobrio de ejecucion semanal con estado pendiente, incompleto o cumplido.
* Recomendacion practica unica basada solo en transacciones confirmadas.
* Persistencia Supabase para reviews semanales con RLS por usuario.
* Dashboard principal muestra la accion semanal sin convertir checks en movimientos reales.
* Tests de analisis semanal y persistencia agregados al comando `npm run test:parser`.

## v2.0.0 - Margen Financiero

* Nueva seccion Margen para medir libertad mensual real.
* Calculo de margen disponible, presion de deuda, tasa de ahorro y estado general.
* Gastos fijos activos conectados como supuestos separados, sin convertirlos en transacciones confirmadas.
* Separacion entre gastos esenciales, no esenciales, deuda mensual y punto de tranquilidad.
* Dashboard operativo muestra el margen mensual y prioriza la revision cuando el estado es fragil o ajustado.
* Tests de margen financiero agregados usando solo movimientos reales y descartando intenciones.

Todas las versiones verificadas con:

* npm run lint
* npm run build
* npm run test:parser

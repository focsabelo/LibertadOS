# Instalador incremental de Libertad OS para Notion

## Decision

Libertad OS incorporara un instalador local, seguro e idempotente para completar una copia operativa del sistema dentro de la pagina de Notion `Libertad OS`. El instalador preservara las bases `Configuracion`, `Movimientos` y `Notas` que el usuario ya creo, completara solamente estructura faltante y no migrara datos financieros desde Supabase durante esta primera fase.

La migracion de datos sera una segunda fase independiente, posterior a la validacion de formulas, relaciones y vistas. Esta separacion evita mezclar errores de estructura con errores de datos y permite comparar Notion con la aplicacion actual antes de trasladar registros reales.

## Objetivo

Dejar el workspace de Notion listo para operar el flujo de Libertad OS:

```text
capturar -> interpretar -> revisar -> confirmar -> calcular
```

Los registros detectados no afectaran metricas. Solo un movimiento con estado `Confirmado`, intencion `Real` y no ignorado podra contribuir a patrimonio, capital invertido, margen o numero de libertad.

## Alcance

### Incluido

- Conectar de forma local con la API oficial de Notion usando la pagina raiz `39127c1919fe80f498f3d8e1cd551470`.
- Descubrir las paginas y bases existentes bajo la raiz antes de proponer cambios.
- Reconocer por titulo y conservar `Sistema`, `Configuracion`, `Movimientos` y `Notas`.
- Completar propiedades compatibles que falten en las bases existentes.
- Crear paginas de navegacion y bases faltantes para dashboard, periodos, gastos fijos, activos, inversiones, deudas, decisiones, negocios, roadmap y revisiones.
- Crear relaciones, formulas, opciones de seleccion, filas iniciales y vistas soportadas por la API.
- Cargar la politica personal de inversion y los hitos patrimoniales vigentes como contenido inicial.
- Ofrecer modo de simulacion por defecto y requerir `--apply` para escribir en Notion.
- Generar un informe local sin secretos con los recursos encontrados, creados, actualizados, omitidos y pendientes de configuracion manual.
- Poder reejecutarse sin duplicar paginas, bases, propiedades ni filas semilla.
- Incluir un lanzador PowerShell que solicite el token de forma oculta y lo mantenga solo en memoria durante la ejecucion.
- Incluir pruebas unitarias del plan, descubrimiento, idempotencia, validaciones financieras y manejo de errores sin llamar a Notion real.

### Excluido de esta fase

- Leer, modificar o borrar datos de Supabase.
- Importar notas, transacciones o configuracion financiera real desde la aplicacion.
- Eliminar o renombrar propiedades creadas por el usuario.
- Sobrescribir formulas existentes que el instalador no pueda validar como equivalentes.
- Crear o alterar credenciales, tokens o conexiones de Notion.
- Guardar el token en archivos, logs, argumentos de linea de comandos o Git.
- Crear automaticamente propiedades de boton o automatizaciones que la API publica no exponga de forma estable.
- Apagar, reemplazar o modificar la aplicacion Next.js actual.

## Alternativas descartadas

### Reconstruccion completa

Crear un workspace nuevo simplificaria el codigo, pero descartaria el avance ya validado y aumentaria el riesgo de divergencia entre formulas. Se descarta porque el usuario ya construyo y probo `Configuracion` y `Movimientos`.

### Automatizacion por navegador

Controlar clics permitiria configurar elementos que la API no soporte, pero seria fragil ante cambios visuales, idioma, sesion y latencia. Solo se usara como alternativa manual documentada para los pocos ajustes que no admita la API.

## Arquitectura

El instalador vivira separado de la aplicacion productiva y usara `fetch` de Node.js, sin dependencias nuevas.

```text
scripts/notion/
├── cli.mjs              entrada, argumentos y codigos de salida
├── notion-client.mjs    transporte HTTP y paginacion
├── discovery.mjs        inventario de paginas, bases y data sources
├── blueprint.mjs        definicion declarativa de Libertad OS
├── planner.mjs          compara estado real con blueprint
├── executor.mjs         aplica operaciones permitidas
├── report.mjs           resumen sanitizado
└── run-setup.ps1        lectura oculta del token y lanzamiento

tests/notion/
├── blueprint.test.mjs
├── planner.test.mjs
├── executor.test.mjs
└── safety.test.mjs
```

`blueprint.mjs` sera la unica fuente de verdad de la estructura deseada. El planner producira operaciones declarativas como `create_page`, `create_database`, `add_property`, `create_view` y `seed_row`. El executor no tomara decisiones de producto: solo ejecutara el plan recibido.

El cliente HTTP se inyectara en discovery y executor. Las pruebas usaran un transporte en memoria, evitando mocks de detalles internos y evitando trafico real.

## Autenticacion y secretos

El usuario creara y compartira una conexion interna de Notion con permisos de lectura, insercion y actualizacion. El instalador no recibira ni almacenara el token en el repositorio.

`run-setup.ps1` solicitara el token como `SecureString`, lo convertira temporalmente dentro del proceso, establecera `NOTION_TOKEN` solo para el proceso hijo y limpiara memoria y variable al finalizar. El script Node rechazara cualquier intento de pasar el token mediante argumentos.

El informe nunca imprimira encabezados HTTP, cuerpos de autenticacion ni variables de entorno. Los errores de Notion se reduciran a codigo HTTP, codigo de API, recurso y mensaje sanitizado.

## Descubrimiento e identidad

La identidad primaria de un recurso sera su ID de Notion una vez descubierto. En la primera ejecucion, el instalador buscara descendientes accesibles de la pagina raiz y resolvera coincidencias por titulo normalizado.

Reglas:

- Una coincidencia unica se adopta y conserva.
- Cero coincidencias genera una operacion de creacion.
- Varias coincidencias generan bloqueo y requieren resolucion manual; el instalador no elegira arbitrariamente.
- Los IDs resueltos se guardaran en `.tmp/notion-libertad-state.json`, sin secretos, para acelerar ejecuciones posteriores.
- Si un ID guardado deja de existir, se repetira el descubrimiento antes de crear nada.

## Modelo de Notion

### Bases preservadas y completadas

#### Configuracion

Una fila `Mi sistema` con fecha base, patrimonio y capital invertido base, sueldo mensual, gasto mensual deseado, aporte mensual, retorno esperado, cotizacion UYU/USD y regla 70/20/10. Mantendra las formulas de gasto anual, numero de libertad y validacion de porcentajes.

#### Movimientos

Fuente central de previews y datos confirmados. Mantendra estado, tipo, intencion, importe, moneda, cotizacion historica, fecha, categoria, recurrencia, impulso, ignorado, texto original, nota origen y configuracion.

Las formulas de impacto exigiran simultaneamente:

```text
Estado = Confirmado
Intencion = Real
Ignorado = falso
```

#### Notas

Conservara el texto original y relacionara cero o mas movimientos detectados. Incluira estado, carpeta, moneda predeterminada, fecha, recuentos y reconfirmacion pendiente.

### Bases nuevas

- `Meses`: agregados mensuales, margen, ahorro, deuda y categorias esenciales.
- `Gastos fijos`: supuestos mensuales activos separados de movimientos confirmados.
- `Activos`: valor, deuda asociada, valor neto y pertenencia a capital invertido.
- `Inversiones`: clase, valor actual, objetivo, peso y desbalance.
- `Deudas`: principal, cuota, plazo, tasa, costo, uso, riesgo y presion mensual.
- `Decisiones`: simulaciones y filtro anti-error sin impacto real automatico.
- `Negocios`: ingresos, costos, caja, capital, retiros, deuda, valuacion y horas.
- `Roadmap`: hitos, base de medicion, objetivo, condiciones, riesgos y estado.
- `Revisiones`: checklist semanal y cierre mensual.

## Semillas y contenido inicial

El instalador creara solo filas de referencia que no contengan datos personales reales:

- Categorias y clases de activos.
- Politica de inversion descrita en `docs/FILOSOFIA_INVERSION.md`.
- Regla de aumentos 70/20/10.
- Hitos vigentes: Bot 10K, Bot 50K, primera propiedad Section 8, tres propiedades, cinco propiedades, US$500.000 de patrimonio y US$1.000.000 mas cash flow.
- Checklist de revision semanal.

Cada semilla tendra una clave estable. Si ya existe una fila equivalente, se preservara.

## Vistas y navegacion

Cuando la API lo permita, el instalador creara:

- En Movimientos: `Pendientes de confirmar`, `Datos reales` e `Ignorados`.
- En Notas: `Captura rapida`, `Gastos`, `Ingresos`, `Compras grandes` y `Pendientes`.
- En Meses: tabla cronologica y graficos de ingresos, gastos y ahorro.
- En Inversiones: tabla de asignacion y grafico de cartera.
- En Roadmap: tablero por estado.
- En la pagina Dashboard: vistas enlazadas filtradas y widgets soportados.

Los filtros de dashboard nunca incluiran movimientos detectados, intenciones, negaciones o ignorados.

## Ajustes manuales esperados

El informe final incluira un checklist corto para elementos no configurables de forma fiable por API:

- Boton `Confirmar` en Movimientos.
- Boton `Reabrir` en Movimientos.
- Confirmacion visual previa a acciones destructivas.
- Ajustes finos de ancho, orden de propiedades y apariencia de layouts.

La ausencia de estos elementos no habilitara impactos incorrectos, porque las formulas seguiran validando estado, intencion e ignorado.

## Modos de ejecucion

### Simulacion

Comando predeterminado. Lee Notion y muestra el plan, pero no escribe.

```powershell
./scripts/notion/run-setup.ps1
```

### Aplicacion

Requiere una bandera explicita.

```powershell
./scripts/notion/run-setup.ps1 -Apply
```

El executor aplicara operaciones en orden de dependencia: paginas, bases, propiedades simples, relaciones, vistas y semillas. Ante un error, detendra nuevas escrituras, reportara las operaciones ya completadas y permitira reanudar mediante una nueva ejecucion idempotente.

## Manejo de incompatibilidades

- Una propiedad existente con el nombre correcto y tipo correcto se conserva.
- Una propiedad existente con nombre correcto y tipo diferente bloquea esa base; no se convierte automaticamente.
- Una formula existente se compara cuando la API devuelve su expresion. Si no puede verificarse, se informa y no se sobrescribe.
- Una relacion solo se crea cuando ambas bases fueron resueltas y compartidas con la conexion.
- Un `401` detiene con instruccion de renovar token.
- Un `403` o `404` detiene con instruccion de compartir la pagina o base con la conexion.
- Un `409` o `429` se reintenta con espera limitada y luego se informa sin bucle infinito.

## Pruebas

- El blueprint contiene nombres unicos, una propiedad titulo por base y formulas financieras protegidas.
- El planner no genera operaciones cuando el workspace ya coincide.
- El planner completa propiedades faltantes sin emitir eliminaciones.
- Titulos duplicados bloquean la aplicacion.
- Tipos incompatibles bloquean solo el recurso afectado.
- El modo simulacion no invoca metodos de escritura.
- El executor respeta el orden de dependencias.
- Una segunda aplicacion sobre el estado resultante produce cero escrituras.
- El token no aparece en planes, informes ni errores.
- Ninguna vista de datos reales omite los filtros de confirmacion, intencion e ignorado.

## Migracion de datos: segunda fase

Una especificacion separada cubrira la exportacion y transformacion de Supabase. Esa fase comenzara solo despues de que el usuario valide la estructura de Notion con datos temporales.

La migracion debera:

- Hacer respaldo previo.
- Leer sin borrar ni modificar Supabase.
- Conservar texto original, analisis detectado y fechas de confirmacion.
- Importar como reales solo transacciones ya confirmadas.
- Deduplicar mediante IDs de origen estables.
- Comparar totales y formulas entre la app y Notion antes del cierre.

## Criterios de aceptacion

- La simulacion describe cambios sin escribir en Notion.
- La aplicacion conserva todo el contenido existente.
- Las bases y paginas incluidas quedan creadas o reconocidas.
- No existen duplicados tras dos ejecuciones.
- Las formulas financieras solo leen movimientos confirmados, reales y no ignorados.
- Las relaciones entre notas, movimientos, configuracion y agregados funcionan.
- El token nunca se guarda ni se imprime.
- Los ajustes no soportados aparecen como checklist manual concreto.
- Supabase y la aplicacion actual permanecen intactos.

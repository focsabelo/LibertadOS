# Libertad OS — sistema financiero nativo en Notion

## Decisión

Notion pasa a ser la única interfaz y fuente de verdad operativa de Libertad OS. La app Next.js y Supabase se usan una sola vez como fuente de migración y dejan de participar en la operación diaria.

El sistema se resuelve prioritariamente con bases, relaciones, fórmulas, rollups, plantillas y vistas nativas de Notion. No habrá una sincronización periódica ni una dependencia permanente de la app.

## Objetivos

- Migrar a Notion el estado financiero vigente de la app sin perder ni duplicar datos.
- Registrar manualmente cada hecho financiero en `Movimientos`.
- Tratar cada movimiento creado por el usuario como real y confirmado desde el alta.
- Recalcular inmediatamente Dashboard, Revisión, Margen, Configuración y Roadmap.
- Conservar como manuales únicamente los supuestos y valores que requieren decisión o valuación humana.
- Mantener la lógica financiera actual de Libertad OS.

## Alcance de la migración

La migración toma de Supabase, cuando existan:

- configuración y snapshot base;
- movimientos confirmados;
- gastos fijos;
- activos y deudas;
- inversiones y cartera objetivo;
- revisiones y datos del roadmap que tengan equivalente en Notion.

La migración es conservadora:

- no borra registros existentes de Notion;
- no sobrescribe datos únicos sin una equivalencia comprobable;
- deduplica por identificador estable y, si falta, por tipo, fecha, importe, moneda y texto;
- guarda trazabilidad del origen;
- produce una conciliación antes de declarar a Notion como fuente definitiva.

## Modelo operativo

### Movimientos

`Movimientos` es la entrada cotidiana. Los campos visibles para carga son:

- movimiento;
- fecha;
- tipo;
- categoría;
- importe original;
- moneda;
- cotización, cuando corresponda;
- recurrente;
- impulso;
- datos de deuda necesarios cuando el tipo sea deuda.

Un alta manual equivale a:

```text
Estado = Confirmado
Intención = Real
Ignorado = false
```

No se requiere botón de confirmación. Los estados de detección permanecen solo para datos históricos migrados que necesiten trazabilidad; no forman parte del flujo cotidiano nuevo.

Cada movimiento se enlaza con la fila canónica de Configuración y con el período correspondiente. Las vistas de alta deben completar esas relaciones sin exigir trabajo adicional al usuario.

### Configuración

Continúan siendo supuestos manuales:

- fecha base;
- patrimonio base;
- capital invertido base;
- sueldo mensual;
- gasto mensual deseado base;
- aporte mensual;
- retorno anual esperado;
- regla 70/20/10;
- cotización UYU/USD cuando el usuario decida actualizarla.

Los resultados derivados no son editables ni se duplican como texto estático.

### Bases complementarias

`Activos`, `Deudas`, `Inversiones`, `Gastos fijos`, `Meses`, `Revisiones` y `Roadmap` conservan objetos que no pueden representarse correctamente como un movimiento aislado. Sus valores derivados se conectan a la fila canónica de Configuración o a los períodos mediante relaciones y rollups.

La valuación actual de activos, deuda pendiente y posiciones de inversión sigue siendo manual cuando depende de información externa. Los totales, impactos, distancias y porcentajes son automáticos.

## Lógica financiera

- Gasto anual = gasto mensual deseado efectivo × 12.
- Número de libertad = gasto mensual deseado efectivo × 12 × 25.
- Progreso = patrimonio neto efectivo / número de libertad.
- Ingresos y ahorros confirmados aumentan el patrimonio efectivo.
- Gastos y deudas confirmados reducen el patrimonio efectivo.
- Inversiones confirmadas aumentan capital invertido y patrimonio efectivo sin doble conteo.
- Un gasto recurrente aumenta el gasto mensual deseado efectivo desde su fecha.
- Un gasto puntual solo afecta el número de libertad mediante su impacto mensual anualizado cuando se muestra `Impacto libertad`.
- Vivienda, transporte y comida mantienen agregados visibles.
- Los movimientos en UYU usan la cotización introducida por el usuario y conservan importe, moneda y tasa originales.

## Portada y navegación

Se elimina el bloque de `snapshot manual` como fuente aparente de verdad. La portada muestra vistas compactas de registros canónicos:

- patrimonio actual;
- capital invertido actual;
- margen mensual;
- progreso hacia libertad;
- movimientos recientes;
- advertencias de datos incompletos;
- próximo hito del roadmap.

Los valores se presentan desde propiedades calculadas de las bases, no como texto escrito a mano. La entrada cotidiana queda accesible desde una vista simple de `Movimientos` con solo los campos necesarios.

## Actualización inmediata

Las fórmulas y rollups se actualizan al guardar. La arquitectura no depende de trabajos programados.

La relación con Configuración se completa desde la plantilla de alta. La relación con el período se resuelve desde la vista mensual de captura. Los movimientos retroactivos se crean desde el período correspondiente para conservar la asignación correcta sin procesos externos.

## Errores y seguridad de datos

- Si falta fecha, moneda o cotización necesaria, el movimiento queda visible como incompleto y no simula un valor USD cero.
- La migración no elimina datos de ninguna fuente.
- Los movimientos duplicados se marcan para conciliación; no se borran automáticamente.
- Las simulaciones y decisiones no afectan resultados reales.
- Editar o eliminar un movimiento recalcula todos los resultados relacionados inmediatamente.
- La fecha base evita contar dos veces saldos históricos y movimientos migrados.

## Verificación

La implementación se valida con:

1. conciliación de conteos y totales entre Supabase y Notion;
2. un movimiento de prueba por tipo;
3. un movimiento UYU con cotización manual;
4. un gasto recurrente y su impacto en el número de libertad;
5. edición y eliminación controlada de movimientos de prueba;
6. revisión de patrimonio, capital invertido, margen, progreso y roadmap;
7. confirmación de que los datos preexistentes permanecen disponibles.

## Criterios de aceptación

- El usuario opera únicamente desde Notion.
- Un movimiento nuevo cuenta inmediatamente como confirmado.
- Los indicadores cambian al guardar, sin sincronización periódica.
- La lógica coincide con la app vigente.
- Solo los supuestos, la cotización y las valuaciones externas requieren edición manual.
- La portada no contiene KPI estáticos o snapshots manuales.
- Los datos migrados están conciliados y no duplicados.
- Ningún dato existente se elimina durante la implementación.

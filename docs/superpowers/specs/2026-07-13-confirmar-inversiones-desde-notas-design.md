# Confirmar inversiones desde Notas

## Objetivo

Permitir registrar una inversión real desde `Notas`, revisarla y confirmarla de forma explícita. Cada inversión confirmada debe quedar vinculada a un destino concreto, alimentar el aporte realizado del mes y reflejarse en la inversión correspondiente mediante el modelo vigente de capital base más movimientos confirmados.

## Alcance

- Habilitar `inversion` como tipo confirmable desde Notas.
- Exigir monto positivo, intención real, elemento no ignorado y destino de inversión válido.
- Detectar automáticamente los destinos estándar cuando la frase sea suficiente.
- Mostrar un selector de destino para revisar o completar la detección.
- Incluir inversiones personalizadas existentes como destinos seleccionables.
- Mantener bloqueada una inversión genérica que no tenga destino.
- Conservar la confirmación explícita y el flujo seguro de reconfirmación de notas editadas.
- Mantener sin cambios el historial mensual propio del bot para evitar duplicar sus aportes.

No se agregará una tabla nueva ni se cambiará el stack. Las inversiones confirmadas reutilizarán las notas y transacciones confirmadas existentes.

## Flujo de usuario

1. La persona escribe una nota como `Invertí USD 500 en ETF USA el 13 de julio`.
2. El parser detecta tipo, monto, moneda, fecha y, cuando sea posible, el destino.
3. El panel de datos detectados muestra el tipo `Inversión` y un campo `Destino`.
4. Si el destino falta o no es válido, el elemento explica que debe seleccionarse una inversión antes de confirmar.
5. La persona revisa los datos y confirma manualmente.
6. La transacción queda asociada a la nota y conserva el texto original y los datos detectados.
7. `Revisión` suma el aporte dentro del mes de la fecha confirmada.
8. `Inversiones` atribuye el movimiento al destino elegido usando el cálculo existente de capital base más movimientos confirmados.

## Destinos

Los destinos estándar son:

- ETF Estados Unidos;
- ETF Europa;
- mercados emergentes;
- oro;
- Bitcoin;
- bienes raíces.

El bot no aparecerá en este selector porque conserva su flujo específico `Historial mensual → Confirmar mes`.

Las inversiones personalizadas activas se agregarán al selector con su identificador estable y su nombre visible. Si el parser no conoce una inversión personalizada, la persona podrá elegirla manualmente.

## Modelo y compatibilidad

El campo `category` existente seguirá siendo el vínculo del movimiento con su destino. Los activos estándar conservarán sus categorías actuales y los personalizados usarán su identificador estable. Esto evita una migración de Supabase y mantiene compatibles las transacciones históricas.

La lógica de cartera se ampliará para atribuir movimientos confirmados a activos personalizados. Los movimientos del bot no se crearán desde Notas para no sumar el mismo aporte dos veces.

## Reglas de confirmación

Una inversión es confirmable solo cuando:

- `intent === "real"`;
- el monto es mayor que cero;
- no está ignorada;
- tiene un destino estándar permitido o el identificador de una inversión personalizada disponible.

Las frases de intención, pensamiento o negación continúan sin ser confirmables. Una frase como `Invertí USD 500` queda detectada para revisión, pero bloqueada hasta seleccionar un destino.

## Interfaz y mensajes

- El encabezado del elemento detectado mostrará `Inversión`, no `Fuera de Notas`.
- Los elementos de inversión mostrarán un selector `Destino` debajo del tipo.
- La opción inicial para un destino ausente será `Elegí una inversión`.
- El mensaje bloqueado indicará `Elegí dónde invertiste antes de confirmar` cuando esa sea la única condición faltante.
- El resumen de Notas contará la inversión válida entre los registros guardables.
- Los demás tipos que actualmente están fuera de Notas mantendrán su comportamiento.

## Errores y seguridad

- La selección de destino modifica únicamente el dato detectado hasta la confirmación.
- No se crea una transacción si falla la persistencia atómica existente.
- Editar una nota confirmada sigue retirando temporalmente sus movimientos hasta reconfirmar la nueva versión.
- No se infieren destinos personalizados por coincidencias débiles; ante duda, se exige selección manual.

## Verificación

Se cubrirán al menos estos casos:

1. inversión real con ETF USA detectado es confirmable;
2. inversión real sin destino queda bloqueada;
3. intención o negación de inversión queda bloqueada aunque tenga destino;
4. selección manual de un activo personalizado habilita la confirmación;
5. la transacción confirmada conserva destino, monto, moneda, fecha y texto original;
6. Revisión atribuye el aporte al mes de la fecha confirmada;
7. la cartera atribuye el movimiento a un activo estándar;
8. la cartera atribuye el movimiento a un activo personalizado;
9. el bot no aparece como destino de Notas ni duplica su aporte.

La implementación seguirá TDD: cada comportamiento nuevo se introducirá con una regresión que falle por la ausencia de la función antes de modificar código productivo.

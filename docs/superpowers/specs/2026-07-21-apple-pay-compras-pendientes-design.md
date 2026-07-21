# Compras pendientes desde Apple Pay

**Fecha:** 2026-07-21

**Estado:** aprobado para planificacion

**Producto:** Libertad OS

## Objetivo

Conectar una automatizacion personal de Apple Pay en iPhone con Libertad OS mediante una unica solicitud HTTP por pago. La solicitud crea una compra pendiente privada y los recordatorios Web Push se repiten cada dos horas, dentro de la franja activa, hasta que el usuario registra y confirma el gasto en una nota vinculada.

## Decisiones aprobadas

- Se amplia la infraestructura Web Push existente de Libertad OS.
- Cada compra se vincula explicitamente con una nota mediante la accion `Registrar en Notas`.
- Confirmar esa nota resuelve solo la compra vinculada; nunca se resuelve automaticamente la compra mas antigua.
- El Atajo se autentica con una clave privada, aleatoria y revocable por usuario.
- Libertad OS incluye la generacion de la clave y una guia para configurar el Atajo.
- La franja activa es de 08:00 inclusive a 00:00 exclusiva en `America/Montevideo`.
- El primer recordatorio vence dos horas despues de la compra. Si ese instante cae fuera de la franja activa, se posterga hasta las 08:00.
- Los recordatorios siguientes vencen dos horas despues del ultimo envio exitoso, con el mismo ajuste de franja.
- Monto, moneda y comercio son opcionales porque la automatizacion de Apple Pay puede no proporcionarlos.

## Flujo funcional

### 1. Preparacion del Atajo

En Configuracion, el usuario abre el bloque `Apple Pay` y genera una clave privada. Libertad OS muestra la clave una sola vez, la URL del endpoint y las instrucciones para crear una automatizacion personal que realice una unica solicitud `POST` por pago.

El Atajo envia:

- la clave privada en `Authorization: Bearer <clave>`;
- un identificador de evento UUID generado en el iPhone;
- la fecha y hora del pago en formato ISO 8601;
- monto, moneda y comercio solo cuando esten disponibles.

La fecha y hora del servidor se usa como respaldo si el Atajo no incluye una fecha valida. El usuario nunca envia un `user_id` confiable: el servidor obtiene el usuario exclusivamente de la clave validada.

### 2. Captura idempotente

Una Edge Function publica valida la clave y el cuerpo antes de crear datos. Una solicitud valida crea una compra con estado `pending`, origen `apple_pay` y proximo recordatorio calculado para dos horas despues.

La combinacion de usuario, origen e identificador de evento es unica. La primera solicitud responde `201`; repetir el mismo evento responde `200` con la compra existente y no modifica su calendario ni crea duplicados.

### 3. Recordatorios

Supabase Cron ejecuta el procesador cada cinco minutos. El procesador reclama compras vencidas de forma atomica para impedir que dos ejecuciones envien el mismo aviso.

El aviso se entrega a las suscripciones Web Push activas del usuario. El payload no contiene monto, comercio, nombre de nota ni otro dato financiero visible en la pantalla bloqueada. La copia base es `Tenes una compra pendiente de registrar` y el enlace abre la compra correspondiente dentro de Notas.

Despues de al menos una entrega exitosa, la compra registra el envio y agenda el siguiente recordatorio dos horas mas tarde. Si todos los dispositivos fallan de forma temporal, el sistema libera o vence el reclamo para reintentar durante la franja activa. Los endpoints que respondan `404` o `410` se desactivan conforme al comportamiento Web Push existente.

Si no hay una suscripcion activa, la compra permanece pendiente y visible. Activar notificaciones permite que vuelva a ser elegible sin perderla.

### 4. Registro definitivo en Notas

La seccion Notas muestra `Compras pendientes` de la mas reciente a la mas antigua. Cada fila muestra fecha y hora y, dentro de la aplicacion autenticada, monto, moneda y comercio cuando existan.

`Registrar en Notas` crea una unica nota vinculada con los datos disponibles y marcadores claros para completar lo que falte. Si la nota ya existe, la accion la abre en vez de crear otra.

El usuario edita la nota y usa el boton habitual `Confirmar`. La confirmacion solo puede resolver la compra cuando la nota contiene al menos un movimiento real, no ignorado, confirmable y de tipo `gasto`.

La funcion SQL de confirmacion guarda la nota, sus transacciones confirmadas y la resolucion de la compra dentro de una unica transaccion. Verifica que la compra pertenece al usuario autenticado, esta vinculada con esa nota y sigue pendiente. Un fallo deja tanto la confirmacion como la resolucion sin aplicar.

La compra resuelta deja de aparecer en pendientes y no vuelve a producir recordatorios.

## Modelo de datos

### `pending_purchases`

Tabla privada con:

- `id uuid`;
- `user_id uuid` con referencia a `auth.users`;
- `source text` restringido inicialmente a `apple_pay`;
- `external_event_id uuid`;
- `occurred_at timestamptz`;
- `amount numeric` opcional y positivo cuando exista;
- `currency text` opcional;
- `merchant text` opcional;
- `status text` restringido a `pending` o `resolved`;
- `next_reminder_at timestamptz`;
- `last_notified_at timestamptz` opcional;
- `notification_sequence integer` no negativo;
- `reminder_claimed_at timestamptz` opcional;
- `linked_note_id uuid` opcional y unico;
- `resolved_at timestamptz` opcional;
- marcas de creacion y actualizacion.

La identidad idempotente es unica por `(user_id, source, external_event_id)`. La tabla habilita RLS y el cliente autenticado recibe permiso de lectura solo para filas con `auth.uid() = user_id`. Crear, vincular y resolver compras se realiza mediante Edge Functions o funciones SQL validadas; el cliente no puede cambiar directamente el propietario, estado o calendario.

### `apple_pay_webhook_credentials`

Tabla privada administrada por Edge Function con:

- `user_id uuid` como identidad del propietario;
- hash criptografico de la clave aleatoria;
- pista corta no sensible para reconocer la clave;
- fechas de creacion, rotacion y revocacion.

La clave debe tener al menos 256 bits de entropia y se persiste como SHA-256. Supabase nunca guarda el valor en texto plano. Generar una nueva clave revoca la anterior inmediatamente y devuelve el nuevo valor una sola vez al usuario autenticado. La tabla tiene RLS habilitado, pero el cliente no recibe el hash ni puede escribir credenciales directamente.

### Vinculo con notas y entregas

`linked_note_id` referencia la nota creada por `Registrar en Notas`. La base de datos impide que una nota quede vinculada con mas de una compra. Una funcion SQL `create_pending_purchase_note` valida `auth.uid()`, crea la nota y guarda el vinculo en la misma transaccion; las llamadas repetidas devuelven la nota ya vinculada.

Cada recordatorio usa una clave de ocurrencia que incluye la compra y su secuencia o instante programado. Esto permite varios avisos el mismo dia sin colisionar con la deduplicacion diaria de los recordatorios generales. El historial conserva el resultado por suscripcion sin guardar datos financieros en el payload o los errores.

## Interfaces del servidor

### Captura desde el Atajo

La Edge Function acepta solo `POST` y `OPTIONS`. El contrato logico es:

```json
{
  "event_id": "uuid",
  "occurred_at": "2026-07-21T18:30:00-03:00",
  "amount": 1250.5,
  "currency": "UYU",
  "merchant": "Comercio opcional"
}
```

Solo `event_id` es obligatorio. `occurred_at` admite omision y usa el reloj del servidor; los otros campos permanecen nulos si Apple Pay no los entrega. El servidor limita longitudes, normaliza texto vacio a nulo, rechaza montos no positivos y nunca acepta estados o fechas de recordatorio elegidos por el cliente.

Respuestas:

- `201`: compra creada;
- `200`: evento idempotente ya existente;
- `401`: clave ausente, invalida o revocada;
- `405`: metodo no permitido;
- `422`: cuerpo invalido;
- `500`: fallo interno sin detalles sensibles.

### Gestion de la clave

El usuario autenticado puede solicitar la creacion o rotacion de su clave desde Configuracion. La operacion requiere el JWT habitual de Supabase, muestra la clave nueva una sola vez y no expone claves anteriores.

## Calculo de la franja activa

Todos los calculos usan `America/Montevideo` mediante funciones deterministas, sin depender de la zona horaria del servidor.

- Un vencimiento entre 08:00:00 y 23:59:59 conserva su instante.
- Un vencimiento entre 00:00:00 y 07:59:59 pasa a las 08:00 del mismo dia local.
- Sumar dos horas desde un envio que cruza medianoche produce las 08:00 del dia local siguiente.
- El cambio de fecha se calcula en la zona aprobada y luego se convierte a UTC para persistir.

Ejemplos:

- Compra a las 10:15: primer aviso a las 12:15.
- Compra a las 21:30: primer aviso a las 23:30.
- Compra a las 22:30: primer aviso a las 08:00 del dia siguiente.
- Envio exitoso a las 23:45: siguiente aviso a las 08:00 del dia siguiente.

## Experiencia de usuario

### Configuracion

El bloque `Apple Pay` incluye:

- estado de la integracion;
- accion `Generar clave` o `Reemplazar clave`;
- advertencia de que la clave se muestra una sola vez;
- copia de la URL y de la clave recien generada;
- pasos del Atajo para generar UUID, obtener fecha actual y realizar una unica solicitud;
- accion para revocar la clave;
- estados claros de carga, exito y error.

### Notas

`Compras pendientes` es un bloque compacto que no reemplaza el flujo de notas existente. Cada compra ofrece `Registrar en Notas`. El enlace desde una notificacion selecciona la compra y lleva el foco a esa accion.

La nota precargada conserva el principio de confirmacion sagrada: una plantilla incompleta no actualiza el dashboard. El usuario debe proporcionar los datos necesarios para que el parser produzca un gasto real confirmable y luego pulsar `Confirmar`.

## Seguridad y privacidad

- La clave del Atajo tiene alcance exclusivo para crear compras pendientes del usuario asociado.
- No permite leer compras, notas, transacciones, preferencias ni otros datos.
- La comparacion de claves evita diferencias temporales observables y usa el hash de la clave recibida.
- Los limites de longitud y formato se aplican antes de escribir.
- Las tablas privadas tienen RLS habilitado.
- La Edge Function usa acceso privilegiado solo para validar la credencial y crear la fila del usuario identificado.
- Los logs registran codigos de error, no claves, cuerpos, montos ni comercios.
- El payload Web Push es generico y la ruta interna se valida como mismo origen.
- Ninguna clave privada usa prefijo `NEXT_PUBLIC_`.

## Manejo de errores

- Red caida durante el Atajo: el iPhone puede repetir manualmente la solicitud con el mismo `event_id` sin duplicar la compra.
- Clave reemplazada o revocada: la clave anterior responde `401` y no crea datos.
- Fallo de base de datos: se responde con error generico y no se crea una fila parcial.
- Ejecuciones concurrentes del cron: el reclamo atomico impide duplicar el mismo aviso.
- Fallo temporal de Web Push: no se registra como entrega exitosa y se reintenta durante la franja activa.
- Sin suscripcion Web Push: la compra sigue disponible dentro de Libertad OS.
- Confirmacion invalida: una nota sin gasto real confirmable no resuelve la compra.
- Fallo al confirmar: la transaccion SQL revierte tanto los movimientos como la resolucion.

## Pruebas y verificacion

El desarrollo sigue pruebas primero para cada comportamiento nuevo.

- Pruebas puras de suma de dos horas, limites 08:00 y 00:00, cambio de dia y ejemplos aprobados.
- Pruebas de validacion, hash, revocacion e identificacion del usuario por clave.
- Pruebas de idempotencia por evento y rechazo de monto o texto invalidos.
- Inspeccion de migracion para restricciones, claves foraneas, indices, RLS y ausencia de permisos inseguros.
- Pruebas del reclamo atomico, secuencias de aviso, reintentos y varios avisos el mismo dia.
- Pruebas de payload privado y enlaces internos seguros.
- Pruebas del adaptador Supabase para compras y credenciales.
- Pruebas de interfaz para generar/revocar clave, instrucciones, listado, nota unica y enlace profundo.
- Regresion de confirmacion atomica: solo una nota vinculada con al menos un gasto confirmable resuelve la compra.
- Ejecucion de las regresiones de notificaciones y parser, TypeScript, lint y build.
- Prueba manual en iPhone con la PWA instalada, permiso Web Push activo, automatizacion real de Apple Pay, aplicacion cerrada y confirmacion posterior de la nota.

## Despliegue

La entrega requiere:

1. Aplicar la nueva migracion de Supabase.
2. Desplegar la Edge Function de captura y gestion de credenciales.
3. Desplegar el procesador actualizado de recordatorios.
4. Configurar o actualizar Supabase Cron para ejecutarlo cada cinco minutos.
5. Mantener configurados los secretos Web Push ya definidos por Libertad OS.
6. Desplegar la aplicacion con HTTPS.
7. Generar la clave desde Configuracion y configurar el Atajo con la URL publicada.
8. Validar el flujo completo en el iPhone.

## Fuera de alcance

- Obtener por medios no documentados el monto o comercio que Apple Pay no entregue al Atajo.
- Confirmar un gasto sin revision explicita del usuario.
- Resolver automaticamente la compra pendiente mas antigua.
- Resolver una compra al guardar un borrador de nota.
- Recordatorios por correo, SMS, WhatsApp o notificaciones locales independientes.
- Aplicacion nativa de iOS o publicacion en App Store.
- Horarios configurables por usuario en esta primera version.
- Acciones manuales de descartar o resolver una compra sin confirmar el gasto vinculado.

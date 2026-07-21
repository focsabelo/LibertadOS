# Recordatorios push de acciones financieras

**Fecha:** 2026-07-21

**Estado:** aprobado para planificacion

**Producto:** Libertad OS

## Objetivo

Incorporar notificaciones Web Push reales para iPhone y Android que recuerden acciones financieras concretas aunque Libertad OS este cerrada. Los avisos deben ser calmados, accionables, privados y detenerse cuando la accion pendiente se resuelva.

## Decisiones aprobadas

- Compatibilidad: iPhone y Android mediante una PWA instalable.
- Zona horaria: `America/Montevideo`.
- Hora objetivo: 12:00.
- Repeticion: cada 2 dias mientras la accion siga pendiente.
- Aporte mensual: dia 10 de cada mes.
- Revision de metas de ahorro: mensual, el dia 15.
- Datos desactualizados: 30 dias sin cambios.
- Revision de cartera: trimestral.
- Transporte: Web Push estandar con service worker y VAPID.
- Programacion: Supabase Cron invoca una Edge Function que evalua y envia recordatorios.

## Alcance funcional

### 1. Movimientos sin categorizar

El sistema considera pendiente una nota no confirmada que contenga al menos un item con `intent === "real"`, no ignorado, y categoria `sin categoria` o `varios`.

- Primer aviso: a las 12:00 del primer dia elegible.
- Repeticion: cada 2 dias.
- Destino: seccion Notas, priorizando una nota pendiente.
- Resolucion: todos los items elegibles se categorizan, se ignoran o dejan de ser reales.
- La notificacion no confirma movimientos ni altera el dashboard.

### 2. Vencimientos de gastos fijos

Cada gasto fijo activo puede tener un `due_day` opcional entre 1 y 31. Para meses mas cortos, el vencimiento efectivo es el ultimo dia del mes.

- Aviso preventivo: 3 dias antes del vencimiento efectivo.
- Aviso principal: el dia del vencimiento.
- Repeticion posterior: cada 2 dias mientras no se resuelva.
- Destino: Configuracion > Gastos fijos, enfocado en el gasto correspondiente.
- Resolucion: accion explicita "Marcar recordatorio como resuelto" para ese gasto y mes.
- Resolver el recordatorio no crea ni confirma una transaccion. Se conserva la regla de confirmacion manual de Libertad OS.

### 3. Aporte mensual de inversion

- Primer aviso: dia 10 a las 12:00.
- Repeticion: cada 2 dias.
- Destino: Notas, preparada para registrar o revisar una inversion real.
- Resolucion automatica: existe al menos una transaccion confirmada de tipo `inversion` cuya fecha pertenece al mes local actual.
- Un aporte planificado, una nota sin confirmar o una simulacion no resuelven el recordatorio.

### 4. Metas de ahorro

Una meta de ahorro elegible es una meta anual en progreso que tenga `progress_target > 0` y una unidad monetaria reconocible, incluida `USD`, `UYU`, `ARS` o `EUR`.

- Primer aviso: dia 15 a las 12:00.
- Repeticion: cada 2 dias.
- Destino: Vida > Metas anuales.
- Resolucion mensual: la meta fue guardada durante el mes local actual, actualizando su progreso o completandola.
- Las metas no monetarias quedan fuera de este recordatorio.

### 5. Datos desactualizados

Se evaluan tres fuentes independientes:

- Datos base: `dashboard_settings.updated_at`.
- Gastos fijos: la fecha mas reciente entre los gastos activos y el registro de revision explicita de esa fuente.
- Inversiones: la fecha mas reciente entre `target_portfolios`, `bot_opera24hs_investments`, una transaccion confirmada de inversion y el registro de revision explicita de esa fuente.

Una fuente queda pendiente al cumplir 30 dias corridos sin actualizacion.

- Primer aviso: a las 12:00 del primer dia elegible.
- Repeticion: cada 2 dias.
- Agrupacion: un solo aviso lista cuantas fuentes necesitan revision.
- Destino: Configuracion si hay datos base o gastos fijos pendientes; Cartera si solo hay inversiones pendientes.
- Resolucion: editar la fuente o marcar su revision como completada sin modificar importes.

### 6. Revision trimestral de cartera

Los trimestres comienzan el 1 de enero, abril, julio y octubre.

- Primer aviso: primer dia del trimestre a las 12:00.
- Repeticion: cada 2 dias.
- Destino: Cartera.
- Resolucion: accion explicita "Revision completada" para el trimestre local actual.
- La revision no rebalancea, compra, vende ni cambia objetivos automaticamente.

## Frecuencia, agrupacion y deduplicacion

La Edge Function se ejecuta cada hora. Solo procesa preferencias cuya hora local este dentro de una ventana de 60 minutos iniciada a las 12:00 en `America/Montevideo`.

Cada recordatorio genera una clave estable compuesta por usuario, tipo, entidad y periodo. El historial de entregas impide enviar otra notificacion antes de 48 horas. Si varios recordatorios son elegibles en una misma ejecucion, se envia un unico resumen con el numero de acciones pendientes; al abrirlo, Libertad OS muestra la lista de recordatorios y sus enlaces directos.

La entrega se realiza a todos los dispositivos activos del usuario. El control de frecuencia se aplica al recordatorio, no a cada dispositivo, pero el historial conserva el resultado individual de cada suscripcion.

## Experiencia PWA y permisos

Libertad OS incorpora un Web App Manifest con identidad estable, modo `standalone`, iconos adecuados y colores coherentes con el producto. Un service worker controla los eventos `push` y `notificationclick` y abre una URL interna validada del mismo origen.

En Configuracion se agrega un bloque "Notificaciones" con:

- Estado de instalacion y compatibilidad.
- Instrucciones de instalacion para iPhone y Android.
- Boton "Activar notificaciones".
- Boton "Enviar notificacion de prueba".
- Estado del permiso y del dispositivo actual.
- Interruptor independiente para cada una de las seis categorias.
- Resumen fijo de zona horaria, hora, aporte, metas, antiguedad y cartera.
- Accion para desactivar y eliminar la suscripcion del dispositivo actual.

El permiso se solicita unicamente como respuesta a la accion explicita del usuario. En iPhone, la interfaz explica que Web Push requiere instalar la web app en la pantalla de inicio. Si el navegador no soporta Web Push, la app conserva los avisos internos y muestra una explicacion sin bloquear el resto del producto.

## Arquitectura y datos

### Cliente Next.js

- Manifiesto PWA y metadatos de instalacion.
- Service worker servido desde el mismo origen.
- Modulo cliente para registrar el service worker, solicitar permiso, crear o renovar la suscripcion y sincronizarla con Supabase.
- Panel de preferencias integrado en Configuracion.
- Lista interna de recordatorios pendientes para mantener utilidad cuando el push este desactivado.
- Enlaces profundos mediante las secciones existentes de Libertad OS y parametros de entidad validados.

### Supabase

Una migracion crea o extiende las siguientes estructuras:

- `push_subscriptions`: una fila por usuario, endpoint y dispositivo; guarda endpoint, claves publicas de cifrado, agente y ultima confirmacion.
- `notification_preferences`: una fila por usuario; guarda zona horaria, hora local, interruptores y parametros aprobados.
- `notification_resolutions`: resoluciones idempotentes por usuario, tipo, entidad y periodo.
- `notification_deliveries`: intentos y resultados por recordatorio y suscripcion, usados para auditoria y deduplicacion.
- `fixed_monthly_expenses.due_day`: dia mensual opcional con restriccion de 1 a 31.

Todas las tablas privadas habilitan RLS y limitan lectura y escritura a `auth.uid() = user_id`. Las operaciones que requieren coherencia o acceso privilegiado se ejecutan en funciones SQL o en la Edge Function, nunca desde claves privadas expuestas al navegador.

### Edge Function y Cron

La funcion programada:

1. Valida que la invocacion provenga del cron configurado.
2. Selecciona usuarios dentro de su ventana horaria.
3. Evalua reglas con fechas locales deterministas.
4. Descarta reglas resueltas o enviadas en las ultimas 48 horas.
5. Agrupa pendientes por usuario.
6. Envia Web Push a suscripciones activas.
7. Registra cada resultado.
8. Elimina endpoints que respondan como expirados o inexistentes.

Supabase Cron usa `pg_cron` y `pg_net` para invocar la Edge Function. La URL y credencial de invocacion se almacenan en Supabase Vault. Las llaves VAPID y cualquier clave privilegiada se mantienen como secretos de la Edge Function y nunca se incluyen en variables `NEXT_PUBLIC_*`.

## Seguridad y privacidad

- El payload push contiene solo texto breve y la ruta interna; no incluye montos, patrimonio, nombres de notas ni contenido financiero sensible en la pantalla bloqueada.
- El service worker solo abre rutas del mismo origen incluidas en una lista permitida.
- Las suscripciones pertenecen al usuario autenticado y pueden revocarse por dispositivo.
- La Edge Function usa acceso privilegiado solo para seleccionar candidatos y enviar; las rutas del cliente siguen protegidas por RLS.
- Los logs no almacenan payloads financieros ni secretos.
- No se confirma, modifica ni elimina informacion financiera como consecuencia de una notificacion.

## Manejo de errores

- Permiso denegado: se muestra el estado y una guia para habilitarlo; no se insiste automaticamente.
- PWA no instalada en iPhone: se muestran pasos de instalacion antes de pedir permiso.
- Suscripcion vencida: respuestas definitivas como 404 o 410 desactivan el endpoint.
- Fallo temporal de entrega: se registra y puede reintentarse en la siguiente ejecucion sin romper la deduplicacion de entregas exitosas.
- Falta de datos: la regla afectada no inventa fechas ni montos; se muestra como configuracion incompleta dentro de la app.
- Meses cortos: un `due_day` mayor al ultimo dia se ajusta solo para calcular el vencimiento efectivo, sin alterar el valor guardado.
- Multiples dispositivos: el fallo de uno no bloquea los restantes.

## Pruebas y verificacion

El desarrollo sigue pruebas primero para cada regla y adaptadores puros siempre que sea posible.

- Pruebas unitarias de fechas locales, meses cortos, trimestres y ventana de mediodia.
- Pruebas de elegibilidad y resolucion para las seis categorias.
- Pruebas de repeticion a 48 horas, agrupacion e idempotencia.
- Pruebas de conversion entre filas Supabase y tipos TypeScript.
- Pruebas de RLS, restricciones, indices y claves unicas mediante inspeccion de migracion.
- Pruebas del service worker para payload valido, ruta permitida y click de notificacion.
- Regresiones de interfaz para instalacion, permiso, preferencias y estados de error.
- Verificacion TypeScript, lint y build por tratarse de un cambio transversal de cliente, configuracion y despliegue.
- Prueba manual final en un iPhone instalado en pantalla de inicio y un Android instalado como PWA, incluyendo entrega con la app cerrada.

## Despliegue

La implementacion requiere estos pasos operativos despues de integrar el codigo:

1. Ejecutar la nueva migracion en Supabase.
2. Generar un par VAPID y guardar la clave privada y el contacto como secretos de la Edge Function.
3. Exponer unicamente la clave publica VAPID al cliente.
4. Desplegar la Edge Function.
5. Guardar URL y credencial de invocacion en Supabase Vault.
6. Activar el trabajo horario de Supabase Cron.
7. Desplegar la aplicacion con HTTPS.
8. Instalar y validar en iPhone y Android.

## Fuera de alcance

- Aplicaciones nativas publicadas en App Store o Google Play.
- SMS, correo electronico o WhatsApp.
- Notificaciones basadas en precios de mercado o variaciones de cartera.
- Rebalanceos, compras, ventas, confirmaciones o cierres automaticos.
- Horarios o frecuencias personalizables en esta primera version, aparte de activar o desactivar categorias.

## Referencias tecnicas

- [Web Push para apps web en iOS y iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
- [Supabase Cron](https://supabase.com/docs/guides/cron)
- [Programar Supabase Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions)

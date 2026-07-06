# Rueda de la vida y metas

## Objetivo

Agregar a Libertad OS una sección principal llamada **Vida** que permita visualizar y cuidar áreas personales sin mezclar información aspiracional con registros financieros. La sección combina una rueda resumida con una vista editable por familias y un registro simple de metas.

La función debe conservar el tono calmo, serio y premium del producto. No debe gamificar el bienestar, emitir juicios ni modificar patrimonio, libertad financiera, notas, transacciones o fórmulas.

## Navegación

- Agregar `Vida` como módulo principal inmediatamente después de `Dashboard`.
- Usar la descripción breve `Rueda y metas`.
- Exponer la sección mediante el hash `#vida`, siguiendo el patrón de navegación existente.

## Modelo conceptual

La rueda contiene tres familias fijas, cada una con tres subáreas fijas:

1. **Relaciones**
   - Amor
   - Amigos
   - Familia
2. **Trabajo**
   - Crecimiento
   - Propósito
   - Dinero
3. **Salud**
   - Mente
   - Cuerpo
   - Alma

Cada subárea tiene:

- un estado manual obligatorio;
- una visión de texto libre que describe la vida deseada.

No existe un campo separado de reflexión sobre el estado actual. El estado manual comunica la situación actual y la visión comunica la dirección deseada.

`Dinero` es una subárea de bienestar y desarrollo económico personal. No se conecta con los cálculos o registros financieros de Libertad OS.

## Estados de las subáreas

Los únicos estados disponibles son:

- `attention`: **Necesita atención**, representado con rojo suave y un icono de alerta;
- `improving`: **En mejora**, representado con amarillo cálido y un icono de avance;
- `good`: **Está bien**, representado con verde sobrio y un icono de confirmación.

El color nunca es la única señal. Todas las representaciones incluyen etiqueta textual e icono accesible.

No existe el estado `Sin evaluar` en una rueda activa. En el primer acceso, la persona completa una configuración inicial obligatoria y asigna uno de los tres estados a las nueve subáreas. La aplicación no elige valores por defecto. La rueda se activa y persiste únicamente cuando las nueve elecciones son válidas.

## Visión de cada subárea

- La visión es opcional y se edita como texto libre.
- Debe admitir frases breves o párrafos pequeños.
- Un ejemplo inicial de contenido es, para `Familia`: “Tener a mi familia y seres queridos cerca, sanos y felices”. Este texto no debe insertarse automáticamente salvo que ya exista como dato guardado por el usuario.
- La edición se guarda automáticamente después de una pausa breve.

## Metas

Las metas se agrupan por una de las tres familias y pueden vincularse opcionalmente a una subárea de esa misma familia.

Cada meta contiene:

- título obligatorio;
- familia obligatoria;
- subárea opcional y coherente con la familia;
- fecha objetivo opcional;
- estado obligatorio: `pending` (**Pendiente**), `in_progress` (**En curso**) o `completed` (**Cumplida**);
- fecha de creación y fecha de última actualización;
- estado de archivo.

Las metas no tienen subtareas, porcentaje de avance ni impacto financiero.

La vista muestra las metas agrupadas por familia y permite filtrar por estado. Las metas cumplidas permanecen visibles hasta que la persona las archive. Las metas archivadas se ocultan de la vista principal. La eliminación requiere confirmación explícita.

## Experiencia de usuario

### Primer acceso

1. Mostrar el título y una explicación breve de la rueda.
2. Presentar las nueve subáreas agrupadas por familia.
3. Exigir una elección manual de estado para cada subárea.
4. Mantener deshabilitada la acción de activar la rueda hasta completar las nueve.
5. Guardar la configuración como una operación completa.
6. Si el guardado falla, conservar todas las elecciones en pantalla, mostrar un error claro y permitir reintentar.

### Uso habitual

La pantalla sigue este orden:

1. encabezado de la sección;
2. rueda compacta con las nueve subáreas y sus estados;
3. tres secciones amplias para Relaciones, Trabajo y Salud;
4. detalle editable de estado y visión por subárea;
5. bloque de metas activas agrupadas por familia.

La rueda funciona como resumen y selector. La edición ocurre en controles estructurados debajo de ella. En pantallas pequeñas, la edición usa una lista vertical y la rueda no contiene controles difíciles de pulsar.

## Dirección visual y accesibilidad

- Usar superficies sobrias, bordes discretos y la jerarquía tipográfica existente.
- Evitar estética gamificada, ilustraciones decorativas, puntuaciones, rachas y celebraciones excesivas.
- Implementar la rueda con SVG propio y sin dependencias nuevas.
- Dar a cada segmento un nombre accesible y un estado legible por tecnologías de asistencia.
- Mantener contraste WCAG AA, foco visible y objetivos táctiles de al menos 44 px donde sea práctico.
- Respetar preferencias de movimiento reducido; la función no necesita animaciones para comunicar cambios.
- En móvil, priorizar etiquetas y controles legibles sobre la forma circular.

## Arquitectura propuesta

### Dominio

Crear una librería enfocada en la rueda de vida que defina:

- familias y subáreas permitidas;
- tipos de estado;
- tipos de metas;
- normalización de datos recibidos;
- validación de la configuración inicial;
- validación de coherencia entre familia y subárea.

Esta librería no depende de React ni de módulos financieros.

### Interfaz

Crear un módulo de interfaz separado del archivo principal del dashboard. Sus unidades deben distinguir:

- configuración inicial;
- rueda resumida;
- editor de familias y subáreas;
- formulario y listado de metas;
- estado de sincronización y errores.

El dashboard únicamente selecciona la sección y proporciona la sesión autenticada necesaria para persistencia.

### Persistencia

Agregar una migración en `supabase/migrations` con dos tablas privadas:

1. `life_wheel_areas`, con una fila por usuario y subárea;
2. `life_goals`, con una fila por meta.

Ambas tablas deben:

- asociar cada registro con `user_id`;
- tener RLS habilitado;
- aplicar políticas de lectura, creación, actualización y eliminación con `auth.uid() = user_id`;
- validar estados y claves conocidas mediante restricciones;
- mantener marcas de tiempo.

La activación inicial debe enviar las nueve subáreas juntas en un único `upsert` masivo. Esa sentencia de base de datos debe ser atómica y no puede dejar una rueda parcialmente activa. Las lecturas incompletas se consideran un estado de error recuperable y vuelven a la configuración con los valores válidos disponibles, sin inventar estados.

## Flujo de datos

1. Al abrir `Vida`, cargar subáreas y metas del usuario autenticado.
2. Si no existen subáreas, mostrar la configuración inicial.
3. Si existen las nueve subáreas válidas, mostrar la rueda activa.
4. Los cambios de estado se persisten inmediatamente.
5. Los cambios de visión usan guardado automático con una pausa breve.
6. Crear, editar, completar, archivar o eliminar metas actualiza la vista tras confirmación del servidor.
7. Un error de red conserva el valor local, muestra el fallo y ofrece reintento; no debe mostrar datos no guardados como definitivamente sincronizados.

## Estados vacíos y errores

- Sin metas: explicar de forma breve que una meta convierte una visión en una dirección concreta y ofrecer `Crear meta`.
- Cargando: usar un estado estable que no simule datos.
- Error de carga: mostrar mensaje y acción de reintento.
- Error de guardado: mantener la edición, marcarla como no sincronizada y permitir reintentar.
- Datos inválidos: ignorar valores desconocidos, informar el problema y no asignar estados automáticamente.

## Verificación

Agregar pruebas enfocadas para:

- exigir exactamente las nueve subáreas en la configuración inicial;
- aceptar únicamente los tres estados definidos;
- impedir que una meta use una subárea de otra familia;
- normalizar datos válidos sin cambiar su significado;
- mantener separada esta información de las fórmulas financieras.

Antes de dar la implementación por terminada:

- ejecutar las pruebas enfocadas;
- ejecutar lint;
- ejecutar build;
- revisar la migración y sus políticas RLS;
- revisar el diff para evitar secretos y cambios no relacionados.

No se usará navegador, preview local ni herramienta de control del navegador. La verificación de interfaz se hará mediante revisión de código, checks de compilación y capturas o feedback aportados por el usuario.

## Entregables

- nueva sección `Vida` en la navegación;
- configuración inicial obligatoria;
- rueda híbrida accesible;
- editores de estado y visión;
- metas simples agrupadas por familia;
- persistencia privada en Supabase;
- migración con RLS;
- pruebas del dominio;
- entrada en `CHANGELOG.md`.

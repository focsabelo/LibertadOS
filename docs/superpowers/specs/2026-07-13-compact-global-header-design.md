# Encabezado global compacto

## Objetivo

Reducir la altura y la carga visual del encabezado global de Libertad OS sin perder acceso a ninguna sección, estados de sincronización, errores ni cierre de sesión.

## Alcance

Este cambio afecta únicamente el encabezado global renderizado por `LibertadDashboard`. No modifica el contenido, la navegación interna ni el comportamiento de Dashboard, Vida, Notas, Revisión, Margen, Configuración o los módulos avanzados.

## Diseño aprobado

El encabezado pasa de una composición tipo portada de dos filas a una barra compacta.

- La marca visible será `Libertad OS`.
- Se elimina el título permanente `Sistema personal de libertad financiera`.
- La navegación principal mantiene accesos directos a Dashboard, Vida, Notas, Revisión y Margen.
- Un control llamado `Avanzado` agrupa Configuración, Política, Inversiones, Negocios propios, Libertad y Roadmap.
- La sección activa conserva una indicación visual y semántica clara.
- El estado de sincronización, los errores y la acción `Salir` permanecen disponibles en el encabezado.

## Comportamiento

### Escritorio

La marca, la navegación principal, `Avanzado` y las acciones de sesión comparten una barra horizontal compacta. `Avanzado` abre un menú anclado al control. Elegir una sección navega mediante el mecanismo existente y cierra el menú.

### Pantallas pequeñas

El encabezado puede distribuirse en dos líneas compactas: marca y acciones en la primera; navegación principal desplazable y `Avanzado` en la segunda. No se ocultan secciones ni se depende de gestos no visibles.

### Menú Avanzado

- Se abre y cierra mediante un botón real.
- Expone `aria-expanded` y `aria-controls`.
- Se cierra al elegir una opción, al presionar `Escape` o al hacer clic fuera.
- Si la sección activa pertenece al grupo avanzado, el control también muestra estado activo.
- Las opciones conservan objetivos táctiles cercanos a 44 px y foco visible.

## Estados

- `Guardando` y los errores se anuncian con las regiones accesibles existentes.
- Los errores permanecen visibles y no dependen solamente del color.
- El estado guardado puede mantenerse en forma compacta; no se elimina la información de sincronización.
- `Salir` continúa siendo accesible sin entrar al menú `Avanzado`.

## Implementación

El cambio se realizará dentro de `src/components/libertad-dashboard.tsx`, reutilizando `primaryModules`, `secondaryModules`, `selectSection`, `SyncStatusPill` y los estilos Tailwind existentes. No se agregarán dependencias ni se cambiará el sistema de rutas.

El estado local del menú, una referencia al contenedor y un efecto para clic exterior y tecla `Escape` serán suficientes. La navegación financiera y la persistencia quedan fuera de alcance.

## Verificación

- Comprobar que todos los destinos actuales sigan siendo alcanzables.
- Comprobar estado activo en navegación principal y avanzada.
- Comprobar apertura, cierre, clic exterior y tecla `Escape`.
- Comprobar foco visible y atributos accesibles.
- Ejecutar la verificación enfocada de navegación y lint del archivo modificado si el alcance final lo justifica.

# Wireframe: alta de administradores desde Perfil

[Ver el wireframe editable en Figma](https://www.figma.com/design/QRQpNfZ6dk324CFQhErqdw/Untitled?node-id=8-8).

La versión vigente contiene 15 pantallas de escritorio de 1440 × 1000. Inicio y acceso siguen la composición de `src/app/page.tsx`, `AuthShell` y `LoginForm`. El panel toma su estructura de `openspec/changes/enhance-company-panel-ui/`: lateral de 248 px, encabezado contextual, tres indicadores, mapa destacado y actividad reciente.

Por indicación del usuario, **Perfil** reúne los datos que la spec llama **Empresa y cuenta** y contiene el acceso a la gestión de administradores. Esta gestión es una propuesta futura: no se modifica la spec ni se implementa en la aplicación.

## Fidelidad

- Texto real en títulos, navegación, labels, encabezados de tabla y botones.
- Campos vacíos; datos y tablas representados por cajas y líneas.
- Métricas, mapas e ilustraciones esquemáticos, sin datos reales ni imágenes de interfaz aplanadas.
- Tipografía Geist, como la aplicación; paleta oficial mediante variables de marca.
- El prototipo representa navegación; los campos no capturan datos, los filtros no ejecutan consultas y no se crean cuentas reales.

## Recorrido

**Inicio → Iniciar sesión → Resumen → Perfil → Administradores → Añadir administrador → Revisar administrador → Administrador añadido.**

| Pantalla | Propósito |
| --- | --- |
| 00 | Inicio: cabecera pública, hero de dos columnas, perspectiva territorial y pilares |
| 01 | Inicio de sesión: lateral de marca 38%, región de formulario 62% |
| 02 | Resumen: tres indicadores, mapa destacado, últimas actividades y accesos |
| 03 | Perfil: empresa, cuenta y acceso a Gestionar administradores |
| 04 | Lista con columnas Nombre, Correo y Rol |
| 05 | Alta: nombre, correo, contraseña y confirmación |
| 06 | Revisión con valores esquemáticos y acción Crear administrador |
| 07 | Confirmación y lista actualizada en baja fidelidad |
| A | Error de acceso |
| B | Campos inválidos o correo duplicado |
| C | Error al crear administrador |
| D | Acceso restringido |
| M | Mapas y áreas: selector, esquema del recinto y detalle |
| N | Módulos informativos: búsqueda, estados y resultados esquemáticos |
| L | Bitácora: filtros y tabla de solo lectura |

Las cinco entradas del lateral son Resumen, Mapas y áreas, Módulos informativos, Bitácora y Perfil. Administradores se abre desde Perfil y no ocupa una entrada independiente del menú principal.

El punto de inicio del prototipo está en 00. A–D tienen puntos de inicio separados para presentar los errores sin añadir botones ficticios de simulación dentro de las pantallas.

## Decisiones confirmadas

- El encargado crea directamente la cuenta con nombre, correo y contraseña; el formulario incluye confirmación de contraseña.
- La cuenta pertenece a la empresa de la sesión y recibe el rol Administrador de empresa.
- No se elige otra empresa ni el rol Superadmin. La contraseña no se muestra en la revisión ni en el listado.
- La creación real de cuentas y sus controles de autorización siguen pendientes de implementación.

## Verificación y fuentes

- `figma-align-panel.js`: construcción de la versión vigente.
- `figma-aligned-state.json`: IDs de las 15 pantallas y sus enlaces.
- Composición revisada mediante captura de Figma: labels legibles, campos vacíos y sin recortes detectados.
- La escritura confirmó el uso de Geist en todas las pantallas y cero nodos de imagen.
- Una lectura automática adicional de campos y recorrido fue rechazada por el límite de llamadas MCP del plan Starter, después de guardar y revisar visualmente el diseño. No se afirma que esa lectura adicional se haya ejecutado.
- Los scripts anteriores y sus registros documentan iteraciones previas; no ejecutarlos sobre la versión vigente.
- Los SVG de `pantallas/`, `flujo-completo.svg`, `vista-previa.png` y `wireframes-figma.zip` son respaldos del primer borrador y no reflejan esta revisión. La entrega vigente es el archivo remoto de Figma.

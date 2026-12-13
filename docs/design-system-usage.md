# Uso de la biblioteca de componentes SCRE

La aplicación compone sus controles con `@lenonwolf/scre-design-system` (instalada desde npm). Este documento registra qué componentes usa cada vista y qué controles nativos quedan, con su motivo.

## Componentes de la biblioteca por vista

| Vista | Archivo | Componentes |
| --- | --- | --- |
| Inicio de sesión y registro | `src/components/onboarding/login-form.tsx`, `registration-form.tsx`, `registration-steps.tsx`, `onboarding-field.tsx` | `Button`, `Input`, `Alert` |
| Activación de cuenta | `src/components/auth/activar-cuenta-form.tsx` | `Button` |
| Recuperación de contraseña | `src/components/password-recovery/*.tsx` | `Button`, `Card` (verificación del código) |
| Aviso de sesión por expirar | `src/components/auth/session-timeout-guard.tsx` | `Button`, `Input` (el diálogo es nativo, ver excepciones) |
| Panel de empresa | `src/components/panel/company-panel.tsx`, `panel-navigation.tsx`, `panel-shared.tsx`, `sections/*.tsx` | `Alert`, `Button`, `Card`, tokens `colors` y `spacing` |
| Áreas del panel | `src/components/panel/panel-areas.tsx` | `Button` |
| Administradores | `src/components/panel/admin-crud.tsx`, `admin/*.tsx` | `Alert`, `Button`, `Card`, `Input`, `Modal`, tokens |
| Cerrar sesión | `src/components/onboarding/session-actions.tsx` | `Button`, tokens `colors` |
| Editor de mapas | `src/components/map/map-controls.tsx`, `controls/*.tsx`, `mapa.tsx`, `editor/*.tsx`, `selection-size-control.tsx` | `Button`, `Input` (nombre del mapa, tamaño personalizado, tamaño de la selección, nombre del área), `Alert` |
| Información de un área | `src/app/mapa/areas/[id]/area-info-form.tsx`, `area-image-section.tsx`, `saved-area-client.tsx` | `Button`, `Input` |
| Confirmaciones (nuevo, abrir y eliminar mapa; recargar área) | `src/components/ui/confirm-dialog.tsx` | `Modal` |
| Errores de ruta | `src/app/error.tsx`, `src/app/global-error.tsx` | `Button` (variante primaria en "Reintentar") |
| Sin conexión | `src/app/offline/page.tsx` | `Alert`, `Button`, `Card` |

Reglas:

- **Variantes:** `primary` para la acción principal de la vista o diálogo y `secondary` para las demás.
- **Operaciones en curso:** usan `loading`, que agrega `aria-busy` e impide un segundo envío.
- **Formularios de acceso:** el botón principal comparte tamaño con `submitButtonStyle` (`src/components/ui/submit-button.ts`).
- **Fondo oscuro:** sobre la barra lateral (`#113323`) se usa la variante primaria con borde menta (`#A4F4CF`), porque la biblioteca no tiene variante inversa.

## Excepciones nativas

Un control es nativo solo cuando la biblioteca no ofrece el comportamiento necesario. Cada excepción tiene un comentario de una línea en el código.

La columna «Botones» es el número de `<button>` nativos del archivo. `tests/unit/design-system-exceptions.test.ts` la compara con el código: si alguien agrega un `<button>` nativo sin registrarlo aquí, la prueba falla.

<!-- tabla-excepciones:inicio -->
| Archivo | Control | Botones | Motivo |
| --- | --- | --- | --- |
| `src/components/map/editor/map-toolbar.tsx` | Herramientas del editor (seleccionar, línea, cuadrado, triángulo, polígono, nodo, puerta, unir, información del área, panel de áreas, imán) y borrar selección | 12 | Solo icono, estado con `aria-pressed`/`aria-expanded` y tamaño compacto de 64 px en una barra densa. |
| `src/components/panel/panel-navigation.tsx` | Navegación de secciones | 1 | Navegación entre vistas con `aria-current` dentro de `<nav>`; `Tabs` de la biblioteca usa `role="tablist"`, otra semántica. |
| `src/components/panel/sections/overview-section.tsx` | Tarjetas de resumen (mapas, áreas, módulos) | 1 | Tarjeta que navega a una sección, con etiqueta, número e icono. |
| `src/components/panel/sections/modules-section.tsx` | Tarjetas de módulos | 1 | Tarjeta seleccionable con `aria-pressed` y contenido compuesto. |
| `src/components/panel/panel-areas.tsx` | Encabezado desplegable de cada área | 1 | Botón que ocupa todo el `h3` con `aria-pressed`/`aria-expanded`. |
| `src/components/onboarding/onboarding-field.tsx` | Mostrar u ocultar contraseña | 1 | Interruptor con solo icono y `aria-pressed`, dentro del campo. |
| `src/components/ui/toast.tsx` | Cerrar notificación | 1 | Cerrar con solo icono (`aria-label`, icono con `aria-hidden`). |
| `src/components/map/area-panel.tsx` | Cerrar panel de áreas | 1 | Cerrar con solo icono (`aria-label`, icono con `aria-hidden`). |
<!-- tabla-excepciones:fin -->

Otros elementos nativos que no son `<button>`:

| Archivo | Elemento | Motivo |
| --- | --- | --- |
| `src/components/auth/session-timeout-guard.tsx` | `<dialog>` del aviso de sesión | No debe descartarse; el `Modal` de la biblioteca siempre cierra con Escape y clic fuera. Sus botones sí son de la biblioteca. |
| `src/components/panel/panel-navigation.tsx` | `<dialog>` del menú móvil | Drawer lateral a pantalla completa; el `Modal` es un cuadro centrado de 480 px. |
| `src/components/map/editor/map-overlays.tsx` | `<dialog>` para nombrar un área | Formulario con validación dentro del diálogo; el pie del `Modal` no admite un botón `submit`. Sus botones sí son de la biblioteca. |
| `src/components/map/area-panel.tsx` | `<dialog>` lateral de áreas | Panel lateral, no un cuadro centrado. |
| Editor de mapas | `<input>` de archivo y de color, `<select>` de tamaño | La biblioteca no tiene selector de archivo ni de color; su `Dropdown` no admite `optgroup` (tamaños por grupo). |
| `src/components/map/map-controls.tsx` | `<select>` de mapas guardados | Pendiente de migrar a `Dropdown` (mejora futura). |
| `src/components/map/editor/map-stage.tsx` | `<input>` para renombrar un área sobre el lienzo | Se posiciona en coordenadas del lienzo y se ajusta al ancho de la etiqueta; el `Input` de la biblioteca ocupa su propio bloque con etiqueta. |
| `src/components/onboarding/registration-steps.tsx`, `area-info-client.tsx` | `<input type="file">` del logo y de la imagen del área | Sin equivalente en la biblioteca. |
| `src/components/password-recovery/verify-code-form.tsx` | Campo del código (`input-otp`) | Un dígito por casilla; la biblioteca no tiene un campo de código. |

## Limitaciones de la biblioteca (mejoras futuras)

- **Foco:** `Button` fija `outline: none` en línea. `globals.css` repone un contorno `#113323` de 2 px para los botones de la biblioteca (`#A4F4CF` sobre superficies oscuras con `focus-visible:outline-mint!`); ver «Foco visible» en `docs/brand-guidelines.md`. Conviene que la biblioteca incluya su propio `:focus-visible`.
- **Deshabilitado:** `#688F7D` al 60 % de opacidad queda en 2.16:1. Para un botón que pasa deshabilitado mucho tiempo se pasa `style={{ color: colors.text, opacity: 1, border: "1px dashed …" }}` (ver «Limpiar filtros» en `admin/admin-list-card.tsx`).
- **Variante inversa:** no existe para superficies oscuras; hoy se resuelve con la variante primaria y un borde menta.
- **Pie del `Modal`:** no permite un botón `submit` ni impedir que se descarte.
- **Tokens:** los nombres no coinciden con los de la app (ver `docs/brand-guidelines.md`).

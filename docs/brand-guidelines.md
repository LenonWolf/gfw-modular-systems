# Manual de marca: paleta de la UI

Esta es la paleta oficial proporcionada para GFW Modular Systems. Se aplica a
toda UI nueva o modificada, incluidas las pantallas Welcome, Sign-In y Log-In.

## Colores oficiales

| Color | Token sugerido | Uso recomendado |
| --- | --- | --- |
| `#A4F4CF` | `brand-mint` | Acentos, destacados y superficies claras. |
| `#A9C2B6` | `brand-sage` | Superficies secundarias y elementos de apoyo. |
| `#688F7D` | `brand-green` | Bordes, iconos y detalles visuales. |
| `#315C48` | `brand-forest` | Acciones principales y elementos interactivos. |
| `#113323` | `brand-deep` | Texto principal y superficies oscuras. |

Los valores hexadecimales son requisitos de marca. Los tokens y usos son una
propuesta inicial de aplicación; pueden adaptarse manteniendo la paleta.

## Colores funcionales de estado

Colores aprobados exclusivamente para comunicar errores. No son colores de marca:
no deben usarse como decoración, fondo de secciones ni acción principal. Siempre
van acompañados de texto o icono.

| Color | Token | Uso | Contraste verificado (WCAG 2.x) |
| --- | --- | --- | --- |
| `#7F1D1D` | `error-text` | Texto de mensajes de error. | 5.29:1 sobre `#A9C2B6`, 7.83:1 sobre `#A4F4CF`, 8.20:1 sobre `#FEE2E2`. |
| `#FEE2E2` | `error-surface` | Fondo de resúmenes y mensajes de error. | Fondo; el texto encima usa `error-text`. |
| `#B91C1C` | `error-border` | Bordes e iconos de campos o mensajes con error. | 3.41:1 sobre `#A9C2B6`, 5.30:1 sobre `#FEE2E2` (mínimo 3:1 no textual). |

`#B91C1C` no debe usarse como color de texto sobre `#A9C2B6` (3.41:1, por debajo
de 4.5:1). Los éxitos y los estados de progreso usan solo la paleta oficial
(`#113323` sobre `#A4F4CF` o `#A9C2B6`) con un icono.

## Tokens de la app y de la biblioteca

La app (`src/app/globals.css`) y la biblioteca `@lenonwolf/scre-design-system`
(`colors`) usan los mismos valores con nombres distintos. Al pasar un color de una
a otra, usar esta tabla, no el nombre:

| Valor | Variable de la app | Clase Tailwind | Token de la biblioteca |
| --- | --- | --- | --- |
| `#A4F4CF` | `--mint` | `mint` | `mint`, `primaryText`, `surfaceHover` |
| `#A9C2B6` | `--sage` | `sage` | `sage`, `surface` |
| `#688F7D` | `--green` | `green` | `medium`, `disabled` |
| `#315C48` | `--forest` | `forest` | `green`, `primary`, `border`, `textMuted` |
| `#113323` | `--deep` | `deep` | `deep`, `forest`, `text`, `primaryHover` |
| `#7F1D1D` | `--error-text` | `error-text` | `errorText` |
| `#FEE2E2` | `--error-surface` | `error-surface` | `errorSurface` |
| `#B91C1C` | `--error-border` | `error-border` | `errorBorder`, `error` |

Ojo: `green` y `forest` significan colores distintos en cada lado. La prueba
[`tests/unit/design-tokens.test.ts`](../tests/unit/design-tokens.test.ts) falla si
la app y la biblioteca dejan de coincidir.

## Contraste del texto

| Texto | Fondo | Contraste | Uso |
| --- | --- | --- | --- |
| `#113323` | `#A9C2B6` | 7.28:1 | Texto normal sobre el fondo de la app. |
| `#113323` | `#A4F4CF` | 10.79:1 | Texto sobre tarjetas y hover secundario. |
| `#A4F4CF` | `#315C48` | 5.96:1 | Texto del botón primario. |
| `#315C48` | `#A9C2B6` | 4.02:1 | **Solo texto grande** (≥ 24 px, o ≥ 18.66 px en negrita). |

`#315C48` sobre `#A9C2B6` no llega a 4.5:1, así que no se usa en texto normal:
el texto normal va en `#113323`. Se conserva en el énfasis del titular de inicio
y en el punto final de los títulos de formulario, que son texto grande.

## Foco visible

Todo control enfocable muestra un contorno `#113323` de 2 px con separación
(7.28:1 sobre `#A9C2B6`); sobre superficies oscuras (`#113323`, `#315C48`) el
contorno es `#A4F4CF`. El `Button` de la biblioteca quita el contorno en su estilo
en línea; `globals.css` lo restituye para todos los botones de la biblioteca. Las
clases `outline-none` solo se usan junto a `focus-visible:ring-2 ring-deep`.

## Deshabilitado

El estado deshabilitado de la biblioteca (`#688F7D` al 60 %) queda por debajo de
3:1. Es aceptable en estados breves (mientras se guarda), pero un botón que pasa
deshabilitado mucho tiempo conserva el texto `#113323` sin opacidad y usa un
borde discontinuo para marcar el estado, como "Limpiar filtros" de administradores
y los `select` deshabilitados. Nunca se comunica solo con color.

## Alto contraste y colores forzados

`globals.css` incluye dos bloques de preferencias del sistema:

- `@media (prefers-contrast: more)`: bordes translúcidos (`border-forest/35`) y
  fondos `bg-mint/30` pasan a sólidos, el texto atenuado (`text-deep/70`) pasa a
  `#113323` y el contorno de foco sube a 3 px.
- `@media (forced-colors: active)`: el foco usa `Highlight` de 3 px, los controles
  bordes `ButtonText`, la sección actual (`aria-current`) y las herramientas
  activas (`aria-pressed`) un borde `Highlight`, y lo deshabilitado `GrayText`.

Se revisan con la emulación de Chrome/Edge DevTools (Rendering → `prefers-contrast`
y `forced-colors`) y con el modo de contraste de Windows.

## Reglas para diseñar e implementar

- Usar esta paleta como base de los componentes, fondos, textos, bordes y estados
  interactivos. No sustituirla por los colores de una plantilla.
- Centralizar los colores en tokens del tema al implementar la UI y reutilizarlos.
- Definir estados de hover, foco, selección y deshabilitado coherentes con la paleta.
- Comprobar el contraste de cada combinación de texto y fondo; pertenecer a la
  paleta no garantiza que una combinación sea legible.
- Acompañar los estados de éxito, advertencia o error con texto o iconos para no
  depender exclusivamente del color.
- Documentar y consultar cualquier necesidad de ampliar la paleta antes de
  incorporar un color de marca adicional.

## Uso con OpenSpec

Antes de proponer, diseñar o implementar un cambio de UI, leer este manual.
Incluir en el diseño la asignación de colores a los componentes y en las tareas
la comprobación de la paleta, los estados interactivos y el contraste.
Los cambios sin interfaz visual no necesitan tareas de marca.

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

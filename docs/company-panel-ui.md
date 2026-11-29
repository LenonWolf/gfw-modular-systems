# Panel de empresa

El cambio `enhance-company-panel-ui` implementa únicamente frontend con Tailwind
CSS v4 y Motion para React (`motion/react`). Sigue el [manual de marca](./brand-guidelines.md)
y conserva los tokens `mint`, `sage`, `green`, `forest` y `deep`.

## Revisar localmente

1. Instalar dependencias con `npm install` si aún no están disponibles.
2. Iniciar Next.js con `npm run dev`.
3. Abrir [la vista de demostración](http://localhost:3000/preview/panel).
4. Para revisar una cuenta real, iniciar sesión y abrir
   [el panel protegido](http://localhost:3000/panel).

La demostración funciona sin base de datos, NextAuth o Supabase Storage. Solo está
disponible con `NODE_ENV=development`; en producción responde 404. No se deben
cambiar variables para eludir la autorización de la ruta protegida.

## Contenido y procedencia

| Sección | Funciones |
| --- | --- |
| Resumen | Indicadores derivados de ejemplos, plano destacado, actividad y accesos. |
| Mapas y áreas | Dos recintos esquemáticos SVG, selección equivalente por lista, detalle y módulos vinculados. |
| Módulos informativos | Búsqueda por título, filtro de estado y lectura de contenido seguro. |
| Bitácora | Búsqueda por entidad, filtro de acción y fechas con zona UTC explícita. |
| Empresa y cuenta | Identidad de la sesión o identidad ficticia claramente identificada en la demostración. |

En el panel protegido, empresa, administrador, ubicación y rol proceden de la
autorización existente. Se reutilizan el logo privado con alternativa de iniciales
y el cierre de sesión. La nueva presentación solo recibe los campos necesarios;
no recibe IDs de base de datos, claves, contraseñas ni rutas de Storage.

**Mapas, módulos y actividad son ejemplos en ambas rutas.** El aviso permanece
visible. No representan recursos ni acciones reales de la empresa. Las selecciones
y filtros viven en memoria y se reinician al recargar; no hay escrituras a APIs,
localStorage o sessionStorage. Tampoco hay editor GIS, CRUD persistente, publicación,
auditoría real ni configuración de MFA.

La autenticación y su backend no se modificaron. Storage y sus pruebas reales del
cambio `integrate-onboarding-auth` continúan pendientes por separado.

## Interacción y accesibilidad

- Cinco secciones con encabezado contextual, foco al navegar y estado activo.
- Menú móvil con dialog nativo, Escape, foco contenido y restauración al cerrar.
- Controles de al menos 44 px; listado de áreas equivalente al plano SVG.
- Filtros combinables, estados vacíos y acción para limpiar filtros.
- Contenido de módulos renderizado como texto, incluso si incluye etiquetas HTML.
- Motion anima los cambios de sección durante 180 ms. El HTML inicial permanece
  estático para mantener la hidratación consistente. Con movimiento reducido se
  desactivan transiciones no esenciales, incluida la opacidad.
- Tailwind controla el layout; los únicos estilos inline son los generados por
  Motion para animación. Se utiliza el paquete público, sin ZURB, Motion+ ni GSAP.

Referencias: [instalación de Motion](https://motion.dev/docs/react-installation) y
[movimiento reducido](https://motion.dev/docs/react-use-reduced-motion).

## Verificación

Pruebas en [panel.spec.ts](../tests/e2e/panel.spec.ts): navegación, filtros,
recarga, aislamiento de APIs/almacenamiento, acceso anónimo, teclado, movimiento
reducido, nombres largos y contraste calculado sobre superficies renderizadas.
Se revisan 360, 768, 1440 y 1920 px y un viewport de 720 px, equivalente al espacio
CSS disponible de una pantalla de 1440 px con zoom al 200 %. Las capturas se
guardan en `test-results/` y la prueba adjunta un informe de contraste a su resultado.

Las pruebas unitarias cubren contratos, vínculos y fechas de fixtures, filtros,
conjuntos vacíos, HTML inerte, proyección de identidad, autorización/denegación y
recuperación del logo privado. La comprobación de producción se realiza con un
servidor `next start` separado de desarrollo.

Comandos de revisión: `npm test`, `npx playwright test`, `npm run lint`,
`npx next typegen`, `npx tsc --noEmit`, `npm run build` y
`openspec validate enhance-company-panel-ui --strict`.

Resultado de la revisión: 86 pruebas unitarias y 20 pruebas de navegador aprobadas;
las nueve del panel se repitieron tras corregir la hidratación. Typegen, TypeScript,
build y validación estricta de OpenSpec aprobados. Lint sin errores, con dos avisos
previos de variables no utilizadas en los scripts locales de wireframes.
Con `next start` en un puerto separado, `/preview/panel` devolvió 404 sin ejemplos
y `/panel?preview=true&demo=true` devolvió 307 hacia `/iniciar-sesion`.

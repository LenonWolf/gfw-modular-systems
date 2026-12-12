# PWA y accesibilidad

## Estrategia offline y caché

El Service Worker de `public/sw.js` se registra en producción y solo intercepta solicitudes `GET` del mismo origen:

- Durante `install` precarga `/offline` y los tres iconos de la aplicación.
- Las navegaciones usan *network-first*: se consulta la red y, si la solicitud falla, se responde con `/offline`. No se guarda ninguna página de navegación en Cache Storage.
- Los recursos públicos de `/_next/static/` y `/icons/` usan *stale-while-revalidate*. Solo se almacenan respuestas `200` del mismo origen.
- Las solicitudes que no estén dentro de estas reglas pasan directamente a la red sin ser almacenadas.

No se almacenan solicitudes que no sean `GET`, rutas `/api` o `/api/*`, ni páginas autenticadas o sensibles: `/panel`, `/mapa`, `/activar-cuenta`, `/recuperar-contrasena`, `/iniciar-sesion` y `/registro`, incluyendo sus rutas descendientes. Las peticiones de otros orígenes tampoco se interceptan. Los datos de usuario y las respuestas de API nunca se incluyen en la precarga.

## Instalación

El Service Worker se habilita en producción sobre HTTPS; `localhost` también es un contexto seguro para desarrollo del navegador. Para probar una compilación local:

```bash
npm run build
npm run start
```

En un navegador compatible, abre el menú del navegador y selecciona **Instalar aplicación** o **Agregar a pantalla de inicio**. En iOS, usa **Compartir → Agregar a pantalla de inicio** en Safari.

## Actualizaciones

`/sw.js` responde con `Cache-Control: no-cache, no-store, must-revalidate` para que el navegador vuelva a comprobar el archivo. Una versión nueva precarga sus recursos y ejecuta `skipWaiting()` al completar la instalación. Durante `activate`, elimina las cachés antiguas con el prefijo `gfw-pwa-` y ejecuta `clients.claim()` para tomar control de las páginas abiertas. Si la instalación del nuevo worker falla, el worker anterior permanece activo.

## Verificación de accesibilidad

### Automática

| Prueba | Qué cubre | Comando |
|---|---|---|
| `tests/e2e/accessibility.spec.ts` | axe (`wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`) sin violaciones `serious`/`critical` en `/`, `/iniciar-sesion`, `/registro`, `/recuperar-contrasena`, `/offline`, páginas legales y `/preview/panel` (5 secciones, 1440 y 375 px). Con cuenta de pruebas, también `/panel` y `/mapa`. | `npm run test:a11y` |
| `tests/e2e/focus-and-targets.spec.ts` | Objetivos táctiles ≥ 44 × 44 px en formularios a 375 px; contorno de foco de los botones de la biblioteca; 3 px con `prefers-contrast: more`; borde de la sección actual con `forced-colors`. | `npm run test:e2e` |
| `tests/e2e/panel.spec.ts` | Contraste del texto renderizado en cada sección, objetivos táctiles de 360 a 1920 px, zoom equivalente al 200 %, teclado y Escape en el menú móvil. | `npm run test:e2e` |
| `tests/unit/heading-structure.test.tsx` | Un único `h1` y jerarquía sin saltos en cada vista. | `npm test` |
| `tests/unit/design-tokens.test.ts` | Colores de la app iguales a los de la biblioteca. | `npm test` |
| `tests/unit/confirm-dialog.test.tsx` | Foco inicial, trampa de Tab, Escape y retorno del foco del `Modal`. | `npm test` |

### Manual

Registra resultados observados; no marques un criterio como aprobado sin probarlo. Las filas automáticas indican qué parte ya cubre una prueba y qué falta revisar a mano.

| Criterio | Comprobación | Resultado | Herramienta, fecha y responsable | Seguimiento |
|---|---|---|---|---|
| Teclado | Recorrer inicio de sesión, registro, recuperación, panel (navegación, bitácora, administradores con crear/editar/eliminar) y editor (guardar, abrir, eliminar) con `Tab`/`Shift+Tab`, `Enter`/`Espacio` y `Escape` en modales: orden lógico, foco visible, sin trampas. | Pendiente (persona). Automatizado: menú móvil, `Modal` y foco de los botones. | | |
| Lectores de pantalla | NVDA (o VoiceOver) en los mismos flujos: anuncios de `role="status"`/`role="alert"`, paginación, mutaciones optimistas y errores de formulario. | Pendiente (persona) | | |
| Contraste WCAG AA | Texto normal 4.5:1, texto grande 3:1, componentes y foco 3:1. | Aprobada (automática): axe sin `color-contrast` y prueba de contraste del panel, 10 de diciembre de 2026. | axe 4.x y Playwright | Repetir en `/panel` y `/mapa` con cuenta de pruebas. |
| Zoom al 200 % | Sin pérdida de contenido ni desplazamiento horizontal. | Con observaciones: automatizado en el panel (720 px); falta el resto de vistas a mano. | | |
| Movimiento reducido | Con `prefers-reduced-motion` las animaciones no son necesarias para operar. | Pendiente (persona). Automatizado: el panel no anima la sección con movimiento reducido. | | |
| Alto contraste | Emulación de `prefers-contrast: more` y `forced-colors: active` en DevTools, y modo de contraste de Windows en Edge: tarjetas, botones, sección actual y foco visibles. | Con observaciones: automatizado el foco de 3 px y el borde de la sección actual; falta la revisión visual. | | |
| Lighthouse | Accesibilidad y PWA sobre `npm run build && npm start`; anotar puntuaciones y errores críticos. | Pendiente (persona) | | |
| Fallback offline | Desconectar la red, navegar a una ruta no precargada y comprobar el mensaje, el botón de reintento y el enlace de inicio. | Pendiente (persona) | | |

**Registro de ejecución**

- Versión/commit: ____________________
- Fecha y navegador/dispositivo: ____________________
- Herramientas (incluido Lighthouse): ____________________
- Hallazgos y acciones pendientes: ____________________

Ejecuta Lighthouse en una compilación de producción para revisar PWA, accesibilidad y rendimiento. Confirma también manualmente el fallback offline y que las rutas sensibles no aparezcan en Cache Storage.

### Limitaciones conocidas

- **Lienzo del editor:** el mapa se dibuja en un `<canvas>` (Konva) que los lectores de pantalla no recorren. La alternativa textual es el panel de áreas y la lista de áreas del panel; axe excluye `canvas` en `/mapa`.
- **Aviso de sesión:** el `<dialog>` de `session-timeout-guard.tsx` no se cierra con Escape a propósito: obliga a elegir entre continuar o cerrar la sesión.
- **Rutas con sesión:** `/panel` y `/mapa` validan la sesión contra la base, así que axe solo las revisa con `E2E_ADMIN_EMAIL` y `E2E_ADMIN_PASSWORD` (ver README). Sin ellas, el panel se revisa en `/preview/panel`, que usa los mismos componentes.
- **Estado deshabilitado de la biblioteca:** `#688F7D` al 60 % no llega a 3:1; se acepta en estados breves (ver `docs/brand-guidelines.md`, «Deshabilitado»).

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

Usa esta plantilla por cada versión y registra resultados observados; no marques un criterio como aprobado sin probarlo.

| Criterio | Comprobación | Resultado |
|---|---|---|
| Teclado | Recorrer enlaces y botones con `Tab`/`Shift+Tab`; activarlos con `Enter` o `Espacio`; confirmar foco visible y orden lógico. | [ ] Pendiente |
| Lectores de pantalla | Revisar el título único, regiones semánticas, nombres accesibles, mensajes de estado y errores con NVDA, VoiceOver o TalkBack. | [ ] Pendiente |
| Contraste WCAG AA | Medir texto normal (mínimo 4.5:1), texto grande (3:1) y componentes/estados visuales (3:1). | [ ] Pendiente |
| Zoom al 200 % | Ampliar el navegador al 200 % y confirmar que no haya pérdida de contenido ni desplazamiento horizontal innecesario. | [ ] Pendiente |
| Movimiento reducido | Activar `prefers-reduced-motion` y verificar que las transiciones y animaciones no sean necesarias para comprender u operar la interfaz. | [ ] Pendiente |
| Fallback offline | Desconectar la red, navegar a una ruta no precargada y comprobar el mensaje, el botón de reintento y el enlace de inicio. | [ ] Pendiente |

**Registro de ejecución**

- Versión/commit: ____________________
- Fecha y navegador/dispositivo: ____________________
- Herramientas (incluido Lighthouse): ____________________
- Hallazgos y acciones pendientes: ____________________

Ejecuta Lighthouse en una compilación de producción para revisar PWA, accesibilidad y rendimiento. Confirma también manualmente el fallback offline y que las rutas sensibles no aparezcan en Cache Storage.

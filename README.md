# GFW Modular Systems

Plataforma web modular con visor cartográfico interactivo. Desarrollada bajo el enfoque de **Seguridad por Diseño (Security by Design)**.

**Instituto Tecnológico de Morelia**
Ingeniería en Sistemas Computacionales | Seguridad del Software (Ago - Dic 2026)

## Stack Tecnológico
- **Frontend & API:** Next.js (App Router), React, Tailwind CSS
- **Cartografía:** Konva.js (react-konva)
- **Base de Datos & ORM:** PostgreSQL (Supabase), Prisma
- **Despliegue & CI/CD:** Vercel / GitHub Actions

## Equipo de Desarrollo
- **Scrum Master & SecOps:** Luis Eduardo Nieves Avila
- **Base de Datos & Trazabilidad:** Vidal David Magaña Herrera
- **Backend & API Lead:** Christian Regina Rodríguez Magaña
- **UI/UX & Frontend Lead:** José Alberto Ruiz Lopez
- **Integrador GIS:** José Antonio Vázquez Fuentes
- **QA & Métricas:** Sebastián Damian Alvarado

## Políticas de Seguridad Mandatorias
Este repositorio opera bajo una estricta Política de Desarrollo Seguro. Todos los colaboradores deben acatar lo siguiente:
1. **Feature Branching:** Prohibido hacer push directo a `main`. Toda tarea debe desarrollarse en una rama `feature/*` o `fix/*`.
2. **Code Review:** Todo Pull Request requiere revisión por pares y aprobación antes de integrarse.
3. **Gestión de Secretos:** NUNCA subir archivos `.env` o `.env.local`. Utilizar el archivo `.env.example` como plantilla para solicitar accesos.
4. **Validación y Sanitización:** Todo endpoint debe validar datos de entrada (Zod) y toda salida o entrada de texto enriquecido debe estar sanitizada (DOMPurify).

## Instalación y Despliegue Local

1. **Clonar el repositorio:**
   ```bash
   git clone [https://github.com/LenonWolf/gfw-modular-systems.git](https://github.com/LenonWolf/gfw-modular-systems.git)
   cd gfw-modular-systems
   ```

## PWA y accesibilidad

Consulta la [guía de PWA y verificación de accesibilidad](docs/pwa-and-accessibility.md) para conocer la estrategia offline, instalación, actualizaciones y lista de comprobación.

### Pruebas de accesibilidad

```bash
npm run test:a11y
```

Ejecuta `tests/e2e/accessibility.spec.ts` con [axe](https://github.com/dequelabs/axe-core-npm/tree/develop/packages/playwright) (`wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`) y falla con violaciones `serious` o `critical`. Revisa las rutas públicas y el panel de demostración (`/preview/panel`, cada sección a 1440 y 375 px).

`/panel` y `/mapa` validan la sesión contra la base, así que necesitan una cuenta de pruebas. Sin estas variables, esas pruebas (y las de `mapa-area` y `panel-area-edit`) se omiten con un aviso:

```bash
E2E_ADMIN_EMAIL=cuenta-de-pruebas@empresa.com
E2E_ADMIN_PASSWORD=********
```

Los colores de la app se comparan con los de la biblioteca en `tests/unit/design-tokens.test.ts` (`npm test`). Las pruebas manuales (teclado, lector de pantalla, Lighthouse) se registran en la [guía de PWA y accesibilidad](docs/pwa-and-accessibility.md).

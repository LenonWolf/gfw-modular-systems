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
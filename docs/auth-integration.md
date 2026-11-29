# Integración de registro y sesión

## Flujos

- `/registro` envía el contrato de registro a `POST /api/auth/registro`: JSON sin logo o FormData con una parte `datos` y un `logo` opcional. Solo un 201 con `ok: true` confirma creación. La confirmación ofrece ir a `/iniciar-sesion`; no inicia sesión automáticamente.
- `/iniciar-sesion` usa `signIn("credentials")` de NextAuth v4 con `correoAdmin` y `contraseniaAdmin`. Se comprueba sesión antes de navegar a `/panel`.
- `/panel` comprueba sesión, administrador y empresa activa en servidor. Muestra datos mínimos y permite cerrar sesión. `GET /api/empresa/logo` usa esa misma identidad; no acepta un ID de empresa del cliente.
- Contraseñas y tokens no se guardan en localStorage, sessionStorage ni URL. Las contraseñas se limpian al terminar la petición. NextAuth mantiene la sesión con sus cookies.

## Contrato y cambios necesarios de backend

Las reglas comunes están en `src/lib/contracts/onboarding.ts`. Los dos módulos de validadores existentes reexportan/adaptan ese contrato. Se conservan los nombres de login; el alta mapea `contraseniaAdmin` a `contrasenia` y omite confirmación, IDs, estatus y roles.

Registro: razón social 2–150 puntos de código, giro y nombre 2–100, correos normalizados a minúsculas, RFC de 12/13 caracteres y claves INEGI relacionadas. Contraseña: mínimo 15 puntos de código, máximo 72 bytes UTF-8, mayúscula, minúscula, número y símbolo. Login admite contraseñas existentes sin imponer la complejidad de alta, respetando el límite de bcrypt. El medidor nunca declara «Fuerte» sin todos los requisitos.

En backend se cambiaron únicamente los validadores compartidos, las rutas de acceso, la denegación de empresas no activas/MFA aún pendiente, el procesamiento de solicitudes/logos y el registro de errores sin datos internos. `authorize` captura fallos de consulta, actualización o bitácora y devuelve rechazo genérico; NextAuth no recibe excepciones de Prisma que puedan terminar expuestas en su respuesta o URL de error. Solo se registra el tipo de error. Se conservaron los comentarios originales; la prueba `backend-comments.test.ts` lo verifica. Los comentarios históricos de validación permanecen, pero las reglas vigentes se definen en el contrato compartido.

## Configuración local

Instalar con `npm ci` y generar Prisma con `npx prisma generate`. Consultar `.env.example` y definir valores privados en `.env`, siempre ignorado por Git:

- `DATABASE_URL`: conexión de aplicación. Con Supabase transaction pooler y Prisma v5, usar `pgbouncer=true` en la query.
- `DIRECT_URL`: conexión accesible con permisos para revisar/aplicar migraciones; la conexión directa de Supabase puede requerir IPv6 o una conexión de sesión compatible.
- `NEXTAUTH_URL`: origen exacto del sitio, por ejemplo `http://localhost:3000`; en producción usar HTTPS. `NEXTAUTH_SECRET`: secreto aleatorio privado de al menos 32 caracteres.
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_LOGOS_BUCKET=company-logos`: solo servidor. No usar `NEXT_PUBLIC_` para la clave privilegiada.

Durante este trabajo se generó un secreto **local** de NextAuth y se preparó el origen local en `.env`; no se imprimió ni se versionó el valor. Las claves de Storage deben obtenerse del proyecto autorizado, no inventarse.

Verificar el bucket existente con `node scripts/setup-logo-bucket.mjs`. Crear un bucket nuevo solo en un proyecto de desarrollo autorizado mediante `node scripts/setup-logo-bucket.mjs --create-development-bucket`. El bucket debe ser privado y admitir como máximo 2 MiB; el servicio verifica esas condiciones antes de subir/leer/borrar. El usuario volvió a solicitar dejar Storage y sus pruebas pendientes el 23 de octubre de 2026; esas operaciones no se ejecutaron ni se inventaron claves.

## Migración de RFC

Está preparada `prisma/migrations/20261014000000_empresa_rfc_unique/migration.sql`. Antes de aplicar, ejecutar `node scripts/check-rfc-migration.mjs` con una conexión autorizada y revisar `npx prisma migrate status`. La inspección exige cero duplicados y valores canónicos. Si falla, corregir los datos mediante una revisión independiente, sin reset ni borrado automático.

**La migración se aplicó en la base de desarrollo autorizada al retomar este cambio.** La inspección encontró cero RFC duplicados/no canónicos y `npx prisma migrate deploy` aplicó únicamente `20261014000000_empresa_rfc_unique`. `npx prisma migrate status` confirmó el esquema actualizado. Las pruebas reales de solicitudes concurrentes con RFC, correo empresarial o correo de administrador repetidos verifican un único 201 y un 409 por pareja, sin empresas huérfanas. No se modificaron ni eliminaron datos existentes para aplicar el índice.

## Logos y reconciliación

El servidor verifica tipo, extensión, firma, tamaño, dimensiones y páginas antes de recodificar a WebP con límites de píxeles. El archivo debe ser PNG/JPEG/WebP, no animado, de máximo 2 MiB, 4096 px por lado y 16 millones de píxeles. No admite SVG. Se elimina metadata; la clave se genera como `{idEmp}/{uuid}.webp` y solo esa referencia va a Empresa.logo.

Si Storage falla no se crea la cuenta. Si la transacción falla después de subir, se elimina el objeto. Una compensación que también falle emite `LOGO_CLEANUP_PENDING` con identificador operativo y clave, sin contraseñas ni payloads. No existe transacción distribuida entre DB y Storage.

Para reconciliar: revisar esas entradas en el entorno autorizado, comparar la clave con todas las referencias Empresa.logo y la fecha del objeto, esperar a que no haya un alta en curso, y confirmar manualmente la eliminación de los objetos sin referencia. No borrar un prefijo completo ni objetos referenciados; documentar la intervención. La descarga pasa por el endpoint autorizado con `private, no-store` y `nosniff`; no se publica una URL permanente.

## Pruebas y pendientes

`npm test` ejecuta contratos, payloads, handlers, autorización, bloqueo, logo/compensación, UI de sesión y preservación de comentarios. `npm run test:e2e` comprueba formularios y navegación con respuestas de API simuladas; no crea empresas reales. Ejecutar además lint, next typegen, tsc y build.

Por decisión del usuario, permanecen pendientes la provisión/verificación de Storage real y la prueba completa con PostgreSQL/Storage aislados e incluido el logo (tareas 1.3 y 7.2). Los resultados de servicios simulados no sustituyen esa evidencia. Las pruebas completas deberán usar un entorno aislado, limpiar solo sus propios IDs/objetos y no hacer reset de una base compartida.

### Comprobación real sin logo

Con el servidor local iniciado, ejecutar solo sobre la base de desarrollo autorizada:

```powershell
node scripts/check-auth-integration.mjs --run-development-check
```

Este script usa el backend real y PostgreSQL, sin interceptar respuestas. Crea empresas/cuentas sintéticas, comprueba hash bcrypt, rol/encargado, transacciones y duplicados concurrentes, bloqueo de quince minutos tras cinco fallos, recuperación tras vencer el bloqueo de la fixture, rechazo de empresa inactiva/MFA no implementado, sesión, panel, parámetros de otra empresa, bitácora, logout y navegación real en Chromium. También verifica que contraseñas, hashes, correos de acceso y cookies de sesión no estén en almacenamiento web. Un mensaje de sincronización sin credenciales de NextAuth en localStorage no se confunde con un token de sesión.

La evidencia sin claves, contraseñas, hashes ni tokens se guarda en `test-results/auth-integration/live-no-logo.json`, ignorada por Git. Es una comprobación parcial sobre la base compartida de desarrollo, no la validación completa aislada con Storage. La limpieza se limita al identificador aleatorio de ejecución y los correos sintéticos exactos: desactiva esas empresas y elimina el bloqueo/MFA temporal de sus cuentas, conservando las entradas de auditoría y añadiendo `QA_FINALIZADA`. No borra bitácoras, no toca empresas ajenas y no restablece la base. Al crear fixtures deja un historial de prueba deliberado, no cuentas de uso personal.

### Permisos y seguridad residual

El responsable de Supabase ajustó la conexión de aplicación para permitir el registro. La comprobación previa detectó permisos UPDATE/DELETE sobre Bitacora además de RLS sin políticas; el rol de aplicación terminó pudiendo insertar tras los ajustes externos. Esto no acredita aislamiento por RLS ni inmutabilidad a nivel de motor. El responsable debe revisar el rol efectivo/bypass y retirar la modificación, borrado y truncado de bitácora sin impedir INSERT/SELECT. La integración deriva la empresa desde la sesión en servidor; no se han cambiado grants, políticas ni roles desde este trabajo.

En la verificación del 23 de octubre de 2026 se aplicaron los parches Next.js/ESLint Next 16.4.2 y Vitest 4.1.12, manteniendo sharp 0.35.5. Se corrigió el aviso crítico de Next.js y los dos avisos moderados de Vitest/mocker. `npm audit --omit=dev` reporta cero vulnerabilidades. Permanecen cinco entradas altas en la cadena de desarrollo de ESLint (`braces` → `micromatch` → `fast-glob` → plugin/config Next); no se aplicó la sugerencia de bajar a presets Next 14 incompatibles ni una actualización mayor forzada.

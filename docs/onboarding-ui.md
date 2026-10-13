# UI pública de GFW

Rutas: `/` (Welcome), `/sign-up` (empresa y administrador principal) y `/log-in` (acceso de demostración).

## Diseño y mantenimiento

La estructura responsive, las alturas, los márgenes y las cuadrículas de acceso usan utilidades Tailwind en `className`. Los colores se exponen mediante `@theme inline` en `globals.css`: `bg-deep`, `text-mint`, etc. El CSS restante conserva estilos compartidos, estados de validación y animaciones; no hace falta duplicarlos como estilos inline de React.

`terrain.tsx` es una ilustración SVG original con curvas de nivel, cauce, caminos, puntos y escala decorativa; no representa datos geográficos reales ni un visor funcional. No usa servicios de mapas externos. Las animaciones respetan `prefers-reduced-motion`.

El panel lateral de acceso ocupa como máximo el alto del viewport, independientemente del formulario. El pie sigue al contenido con margen pequeño; no hay altura mínima artificial del mapa que estire el registro. En móvil, el panel se reduce a la marca.

## Alcance de la demostración

En registro, la contraseña exige de 15 a 128 caracteres, una mayúscula, un número y un símbolo especial. El medidor se actualiza al escribir y marca cada requisito cumplido. Su nivel es orientativo según estas reglas; no estima resistencia criptográfica ni consulta contraseñas filtradas. El login ofrece sugerencias de corrección breves y conserva su propia validación, sin imponer los requisitos de creación de cuenta.

Los formularios comprueban formato y coherencia local. No autentican, no crean empresas/cuentas, no suben logos ni guardan credenciales en almacenamiento del navegador. Los datos quedan solo en memoria mientras se usa el formulario. IDs, roles, estatus, FK y MFA no son datos editables del registro.

El RFC acepta estructura de 12/13 caracteres, prefijo con letras/Ñ/&, fecha posible y sufijo alfanumérico. Ejemplos sintéticos para pruebas: `ABC200101AB1`, `ABCD200229AB1`, `Ñ&A200101AB1`. No se afirma que existan en SAT. Fuente de estructura: [instructivo SAT](https://wwwmatnp.sat.gob.mx/cs/Satellite?blobcol=urldata&blobkey=id&blobtable=MungoBlobs&blobwhere=1705376622590&ssbinary=true). El catálogo local y su procedencia se documentan en `src/data/README.md`.

Antes de integrar backend se necesitan validación autoritativa, unicidad, verificación de correo, autorización, almacenamiento seguro de contraseñas, controles antiabuso y procesamiento seguro de archivos. Estas garantías no pueden obtenerse solo con validación de navegador.

## Comprobaciones

- `npm test`: esquemas, límites, catálogo geográfico y comprobaciones de archivos.
- `npm run test:e2e`: navegación, formularios, logos, ausencia de persistencia, JavaScript desactivado y adaptación responsive. Capturas locales en `test-results/previews/` (ignoradas por Git).
- `npm run lint`, `npx next typegen`, `npx tsc --noEmit` y `npm run build`.
- `npm run dev`: servidor local.

Se alineó ESLint con Next 16 y se instaló Vitest 4.1.11. La auditoría de dependencias de producción no reportó vulnerabilidades. La auditoría completa aún reporta cinco entradas altas en la cadena de herramientas de ESLint (`braces` → `micromatch` → `fast-glob` → plugin/config Next); la sugerencia automática baja a presets Next 14 incompatibles con la configuración actual, por lo que no se aplicó. No hay una corrección publicada para `braces` en el registro consultado. No se afirma que el proyecto esté libre de vulnerabilidades.

# Visor de mapas para visitantes

Componente reutilizable: `src/components/maps/visitor-map-viewer.tsx`.
Recibe `map: VisitorMapData | null`, definido en `src/lib/contracts/map-viewer.ts`.

```tsx
import { VisitorMapViewer } from "@/components/maps/visitor-map-viewer";
import type { VisitorMapData } from "@/lib/contracts/map-viewer";

export function SeccionMapa({ mapa }: { mapa: VisitorMapData | null }) {
  return <VisitorMapViewer map={mapa} />;
}
```

El contenedor entrega el mapa ya cargado, con figuras en orden de dibujo, coordenadas finales (incluida la rotación), puertas y áreas autorizadas. No se aplica nuevamente el valor `rotacion`: el editor ya guarda los puntos rotados. Las figuras sin área también se dibujan.

El visor permite seleccionar áreas con ratón o teclado, consultar descripción e imagen y ampliar/reducir la vista. La selección abre un área a la vez. El zoom y el desplazamiento solo afectan a la vista: no cambian puntos ni dimensiones del mapa.

No incluye edición, formularios, enlaces al editor, creación ni guardado. No consulta APIs de mapas, no usa el almacenamiento del navegador ni depende de Prisma, NextAuth o el panel de administración. Comparte únicamente el dibujo SVG (`MapDrawing`) con el panel.

## Integración y permisos

La futura página de visitantes debe obtener y autorizar los datos antes de pasarlos al componente. No se han creado endpoints públicos ni una nueva forma de autenticación. No basta con recibir un ID de mapa del visitante: el servidor debe comprobar qué mapa puede consultar.

`imageSrc` debe ser una URL de lectura permitida para ese visitante (por ejemplo, un endpoint autorizado o un enlace temporal). Las imágenes se solicitan por el navegador, sin claves en las props. Los endpoints existentes `/api/mapas` y `/api/mapas/imagen` son de administradores; el módulo no los abre a visitantes ni cambia sus permisos. No pasar claves, sesiones ni rutas privadas sin resolver. Los errores de imágenes se muestran como texto.

## Demostración local

Con `npm run dev`, abrir `/preview/mapa-visitante`. Usa exclusivamente datos ficticios y una ilustración estática local, no consulta ni modifica la base. La ruta responde 404 fuera de desarrollo. No es la página final de visitantes.

La interfaz utiliza los tokens oficiales mint, sage, forest y deep; el dibujo conserva los colores de las figuras precargadas. Los controles tienen foco visible, áreas táctiles de 44 px y estados deshabilitados. No hay animaciones de desplazamiento; las transiciones respetan movimiento reducido.

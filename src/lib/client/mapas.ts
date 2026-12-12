import { normalizeMapSize } from "@/lib/mapas/size";
import { upsertArea } from "@/lib/mapas/area-storage";
import { normalizeDoors } from "@/lib/mapas/doors";
import type { Shape, ShapeKind } from "@/lib/mapas/types";
import { api } from "./http";

export type Workspace = { owner: string; id?: string; version?: number; nombre: string; imagenMapa?: string | null; ancho: number; alto: number; shapes: Shape[] };
type CloudArea = { idArea: string; nombre: string; descripcion: string; imagen: string | null; createdAt: string; updatedAt: string };
export type CloudMap = { idMapa: string; nombre: string; version: number; ancho: number; alto: number; imagenMapa: string | null; figuras: { idFigura: string; tipo: string; vertices: { x: number; y: number }[]; color: string | null; rotacion: number; puertas?: unknown; area: CloudArea | null }[] };
export type MapListItem = { idMapa: string; nombre: string };
export const MAPS_PAGE_SIZE = 50;

const reverse: Record<string, ShapeKind> = { LINEA: "line", CUADRADO: "square", TRIANGULO: "triangle", POLIGONO: "polygon" };

export function hydrate(map: CloudMap, owner: string): Workspace {
  const size = normalizeMapSize({ width: map.ancho, height: map.alto });
  const shapes = map.figuras.map((figura, index): Shape => {
    const shape: Shape = { id: index + 1, serverId: figura.idFigura, kind: reverse[figura.tipo], points: figura.vertices.flatMap((p) => [p.x, p.y]), fill: figura.color ?? undefined, rotation: figura.rotacion };
    if (!shape.kind) throw new Error("Tipo de figura desconocido");
    shape.doors = normalizeDoors(figura.puertas, shape.points, shape.kind);
    if (figura.area) {
      const area = figura.area;
      const result = upsertArea({ id: area.idArea, name: area.nombre, description: area.descripcion, imageDataUrl: area.imagen ? `/api/mapas/imagen?path=${encodeURIComponent(area.imagen)}` : null, shape: { kind: shape.kind, points: shape.points, fill: shape.fill, rotation: shape.rotation }, createdAt: area.createdAt, updatedAt: area.updatedAt });
      if (!result.ok) throw new Error(result.error);
      shape.areaId = area.idArea; shape.name = area.nombre;
    }
    return shape;
  });
  return { owner, id: map.idMapa, version: map.version, nombre: map.nombre, imagenMapa: map.imagenMapa, ancho: size.width, alto: size.height, shapes };
}

export function fetchMapasPagina(pagina: number, signal?: AbortSignal) {
  return signal ? api<MapListItem[]>(`/api/mapas?pagina=${pagina}`, { signal }) : api<MapListItem[]>(`/api/mapas?pagina=${pagina}`);
}

export function fetchMapa(id: string, signal?: AbortSignal) {
  return signal ? api<CloudMap>(`/api/mapas/${id}`, { signal }) : api<CloudMap>(`/api/mapas/${id}`);
}

export async function deleteMap(id: string): Promise<void> {
  await api<{ ok: true; idMapa: string }>(`/api/mapas/${id}`, { method: "DELETE" });
}

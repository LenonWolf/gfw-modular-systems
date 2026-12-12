import { normalizeMapSize } from "@/lib/mapas/size";
import { api } from "@/lib/client/http";
import { hydrate, type CloudMap, type Workspace } from "@/lib/client/mapas";
import { getArea, upsertArea } from "./area-storage";

// los fetchers viven en lib/client; se reexportan para no romper importaciones existentes
export { api, ApiError } from "@/lib/client/http";
export { deleteMap, hydrate, type CloudMap, type Workspace } from "@/lib/client/mapas";

export const DRAFT_KEY = "gfw:mapa:workspace:v1";
const kinds = { line: "LINEA", square: "CUADRADO", triangle: "TRIANGULO", polygon: "POLIGONO" } as const;
export function cacheWorkspace(workspace: Workspace) {
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify(workspace));
}
export function cachedWorkspace(): Workspace | null {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "null") as Partial<Workspace> | null;
    if (!parsed || typeof parsed !== "object") return null;
    const size = normalizeMapSize({ width: parsed.ancho, height: parsed.alto });
    return { ...parsed, ancho: size.width, alto: size.height } as Workspace;
  } catch { return null; }
}
export async function imagePath(value: string | null): Promise<string | null> {
  if (!value) return null;
  if (value.startsWith("/api/mapas/imagen?")) return new URL(value, location.origin).searchParams.get("path");
  if (!value.startsWith("data:image/")) throw new Error("Imagen inválida");
  const blob = await (await fetch(value)).blob();
  const { path } = await api<{ path: string }>("/api/mapas/imagen", { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
  return path;
}
export async function saveWorkspace(workspace: Workspace): Promise<Workspace> {
  const figuras = [];
  for (const [orden, shape] of workspace.shapes.entries()) {
    const record = shape.areaId ? getArea(shape.areaId) : null;
    if (shape.areaId && !record) throw new Error("No se encontró la información de un área; recarga el mapa.");
    const imagen = record ? await imagePath(record.imageDataUrl) : null;
    if (record && imagen) upsertArea({ ...record, imageDataUrl: `/api/mapas/imagen?path=${encodeURIComponent(imagen)}` });
    figuras.push({ ...(shape.serverId ? { idFigura: shape.serverId } : {}), tipo: kinds[shape.kind], vertices: Array.from({ length: shape.points.length / 2 }, (_, i) => ({ x: shape.points[i * 2], y: shape.points[i * 2 + 1] })), color: shape.fill ?? null, rotacion: shape.rotation ?? 0, puertas: shape.doors ?? [], orden, area: record ? { ...(/^[a-f0-9-]{36}$/i.test(record.id) ? { idArea: record.id } : {}), nombre: record.name, descripcion: record.description, imagen } : null });
  }
  const map = await api<CloudMap>(workspace.id ? `/api/mapas/${workspace.id}` : "/api/mapas", { method: workspace.id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nombre: workspace.nombre, imagenMapa: workspace.imagenMapa ?? null, ancho: workspace.ancho, alto: workspace.alto, figuras, ...(workspace.id ? { version: workspace.version } : {}) }) });
  const saved = hydrate(map, workspace.owner); cacheWorkspace(saved); return saved;
}

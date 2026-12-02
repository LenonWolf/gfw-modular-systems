import { normalizeMapSize } from "@/lib/mapas/size";
import { getArea, upsertArea } from "./area-storage";
import { normalizeDoors } from "./doors";
import type { Shape, ShapeKind } from "./types";

export type Workspace = { owner: string; id?: string; version?: number; nombre: string; imagenMapa?: string | null; ancho: number; alto: number; shapes: Shape[] };
export const DRAFT_KEY = "gfw:mapa:workspace:v1";
const kinds = { line: "LINEA", square: "CUADRADO", triangle: "TRIANGULO", polygon: "POLIGONO" } as const;
const reverse: Record<string, ShapeKind> = { LINEA: "line", CUADRADO: "square", TRIANGULO: "triangle", POLIGONO: "polygon" };
type CloudArea = { idArea: string; nombre: string; descripcion: string; imagen: string | null; createdAt: string; updatedAt: string };
export type CloudMap = { idMapa: string; nombre: string; version: number; ancho: number; alto: number; imagenMapa: string | null; figuras: { idFigura: string; tipo: string; vertices: { x: number; y: number }[]; color: string | null; rotacion: number; puertas?: unknown; area: CloudArea | null }[] };
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}
export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store" });
  const text = await response.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* respuesta no JSON */ }
  if (!response.ok) {
    const message =
      typeof data === "object" && data !== null && "error" in data && typeof data.error === "string"
        ? data.error
        : "No se pudo completar la operación";
    throw new ApiError(response.status, message);
  }
  if (text && data === null) throw new ApiError(502, "Respuesta inválida del servidor");
  return data as T;
}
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
export async function deleteMap(id: string): Promise<void> {
  await api<{ ok: true; idMapa: string }>(`/api/mapas/${id}`, { method: "DELETE" });
}

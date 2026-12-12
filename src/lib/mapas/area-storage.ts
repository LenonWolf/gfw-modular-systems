import { z } from "zod";
import type { AreaRecord, AreaShapeSnapshot, ShapeKind } from "./types";

export const AREA_STORAGE_KEY = "gfw:areas:v1";
export const AREA_NAME_MAX_LENGTH = 100;
export const AREA_DESCRIPTION_MAX_LENGTH = 2000;
export const MAX_AREA_IMAGE_BYTES = 2 * 1024 * 1024;
export const MAX_AREA_IMAGE_DATA_URL_LENGTH = 4_000_000;

const shapeKindSchema = z.enum(["line", "square", "triangle", "polygon"]);

const areaShapeSchema = z.object({
  kind: shapeKindSchema,
  points: z.array(z.number().finite()).min(4),
  fill: z.string().max(64).optional(),
  rotation: z.number().finite().optional(),
});

const imageDataUrlSchema = z
  .string()
  .max(MAX_AREA_IMAGE_DATA_URL_LENGTH)
  .refine(
    (value) =>
      value.startsWith("data:image/png;base64,") ||
      value.startsWith("data:image/jpeg;base64,") ||
      value.startsWith("data:image/webp;base64,"),
    "Formato de imagen no permitido"
  );

export const areaRecordSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(AREA_NAME_MAX_LENGTH),
  description: z.string().max(AREA_DESCRIPTION_MAX_LENGTH),
  imageDataUrl: z.union([imageDataUrlSchema, z.string().regex(/^\/api\/mapas\/imagen\?path=[a-zA-Z0-9%_.-]+$/)]).nullable(),
  shape: areaShapeSchema,
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export type AreaStorageResult =
  | { ok: true }
  | { ok: false; error: string };

const listeners = new Set<() => void>();

function notifyAreasChanged() {
  for (const listener of listeners) listener();
}

function storage() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function parseAreaStorageSnapshot(raw: string | null): AreaRecord[] {
  if (!raw) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const records = new Map<string, AreaRecord>();
    for (const item of parsed) {
      const result = areaRecordSchema.safeParse(item);
      if (result.success) records.set(result.data.id, result.data);
    }
    return Array.from(records.values());
  } catch {
    return [];
  }
}

export function getAreaStorageSnapshot(): string | null {
  const store = storage();
  if (!store) return null;

  try {
    return store.getItem(AREA_STORAGE_KEY) ?? "";
  } catch {
    return null;
  }
}

export function subscribeAreaStorage(listener: () => void) {
  if (typeof window === "undefined") return () => {};

  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === AREA_STORAGE_KEY) listener();
  };

  listeners.add(listener);
  window.addEventListener("storage", onStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function readAreas(): AreaRecord[] {
  return parseAreaStorageSnapshot(getAreaStorageSnapshot());
}

function writeAreas(areas: AreaRecord[]): AreaStorageResult {
  const store = storage();
  if (!store) {
    return {
      ok: false,
      error: "Este navegador no permite guardar la información del área. Sal del modo privado o permite guardar datos del sitio e inténtalo de nuevo.",
    };
  }

  try {
    store.setItem(AREA_STORAGE_KEY, JSON.stringify(areas));
    notifyAreasChanged();
    return { ok: true };
  } catch (error) {
    const quotaExceeded =
      error instanceof DOMException &&
      (error.name === "QuotaExceededError" ||
        error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
        error.code === 22);

    return {
      ok: false,
      error: quotaExceeded
        ? "No hay espacio local suficiente. Usa una imagen más ligera."
        : "No se pudo guardar la información del área.",
    };
  }
}

export function listAreas(): AreaRecord[] {
  return readAreas();
}

export function getArea(id: string): AreaRecord | null {
  return readAreas().find((area) => area.id === id) ?? null;
}

export function upsertArea(area: AreaRecord): AreaStorageResult {
  const result = areaRecordSchema.safeParse(area);
  if (!result.success) {
    return { ok: false, error: "Los datos del área no son válidos. Revisa el nombre y la descripción e inténtalo de nuevo." };
  }

  const areas = readAreas();
  const index = areas.findIndex((item) => item.id === result.data.id);
  if (index >= 0) {
    areas[index] = result.data;
  } else {
    areas.push(result.data);
  }

  return writeAreas(areas);
}

export function deleteArea(id: string): AreaStorageResult {
  const areas = readAreas().filter((area) => area.id !== id);
  return writeAreas(areas);
}

export function updateAreaDetails(
  id: string,
  details: Pick<AreaRecord, "description" | "imageDataUrl" | "name">
): AreaStorageResult {
  const area = getArea(id);
  if (!area) return { ok: false, error: "El área ya no está disponible. Vuelve al mapa y ábrela de nuevo." };

  return upsertArea({
    ...area,
    ...details,
    updatedAt: new Date().toISOString(),
  });
}

export function updateAreaName(id: string, name: string): AreaStorageResult {
  const area = getArea(id);
  if (!area) return { ok: false, error: "El área ya no está disponible. Vuelve al mapa y ábrela de nuevo." };

  return upsertArea({
    ...area,
    name: name.trim(),
    updatedAt: new Date().toISOString(),
  });
}

export function updateAreaShape(
  id: string,
  shape: AreaShapeSnapshot
): AreaStorageResult {
  const area = getArea(id);
  if (!area) return { ok: false, error: "El área ya no está disponible. Vuelve al mapa y ábrela de nuevo." };

  return upsertArea({
    ...area,
    shape,
    updatedAt: new Date().toISOString(),
  });
}

let areaFallbackCounter = 0;

const randomId = () => {
  const webCrypto = globalThis.crypto;
  if (webCrypto) {
    if (typeof webCrypto.randomUUID === "function") {
      return webCrypto.randomUUID();
    }
    if (typeof webCrypto.getRandomValues === "function") {
      const buf = new Uint32Array(1);
      webCrypto.getRandomValues(buf);
      return `area-${Date.now()}-${buf[0]}`;
    }
  }
  areaFallbackCounter += 1;
  return `area-${Date.now()}-${areaFallbackCounter}`;
};

export function createAreaId() {
  return randomId();
}

export function createAreaRecord({
  name,
  shape,
  description = "",
  imageDataUrl = null,
}: {
  name: string;
  shape: AreaShapeSnapshot;
  description?: string;
  imageDataUrl?: string | null;
}): AreaRecord {
  const timestamp = new Date().toISOString();
  return {
    id: createAreaId(),
    name: name.trim(),
    description,
    imageDataUrl,
    shape,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function shapeSnapshot({
  kind,
  points,
  fill,
  rotation,
}: {
  kind: ShapeKind;
  points: number[];
  fill?: string;
  rotation?: number;
}): AreaShapeSnapshot {
  return {
    kind,
    points: [...points],
    ...(fill ? { fill } : {}),
    ...(rotation !== undefined ? { rotation } : {}),
  };
}

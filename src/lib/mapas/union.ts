import { union, type MultiPolygon, type Polygon, type Ring } from "polygon-clipping";
import { pointsWithinRect, type Rect } from "./geometry";
import { getShapeColor } from "./shape-color";
import type { Shape } from "./types";

export const MAX_UNION_VERTICES = 1000;

export type UnionRejection =
  | "not-enough-shapes"
  | "open-shape"
  | "doors-present"
  | "area-conflict"
  | "invalid-geometry"
  | "multiple-parts"
  | "holes"
  | "too-many-vertices"
  | "outside-map";

export type UnionSuccess = {
  ok: true;
  shape: Omit<Shape, "id">;
  removedIds: number[];
};

export type UnionResult =
  | UnionSuccess
  | { ok: false; reason: UnionRejection };

const reject = (reason: UnionRejection): UnionResult => ({ ok: false, reason });

const toRing = (points: number[]): Ring | null => {
  if (!Array.isArray(points) || points.length < 6 || points.length % 2 !== 0) {
    return null;
  }
  const ring: Ring = [];
  for (let index = 0; index < points.length; index += 2) {
    const x = points[index];
    const y = points[index + 1];
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    ring.push([x, y]);
  }
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    ring.push([first[0], first[1]]);
  }
  return ring.length >= 4 ? ring : null;
};

const flattenRing = (ring: Ring): number[] => {
  const points = ring.slice(0, -1).flatMap(([x, y]) => [x, y]);
  return points;
};

export const unionShapes = (
  shapes: readonly Shape[],
  mapRect: Rect
): UnionResult => {
  if (shapes.length < 2) return reject("not-enough-shapes");
  if (shapes.some((shape) => shape.kind === "line")) {
    return reject("open-shape");
  }
  if (shapes.some((shape) => (shape.doors?.length ?? 0) > 0)) {
    return reject("doors-present");
  }

  const areaKeys = new Set(
    shapes
      .map((shape) => shape.areaId)
      .filter((key): key is string => Boolean(key))
  );
  if (areaKeys.size > 1) return reject("area-conflict");

  const rings = shapes.map((shape) => toRing(shape.points));
  if (rings.some((ring) => ring === null)) return reject("invalid-geometry");

  const polygons: Polygon[] = (rings as Ring[]).map((ring) => [ring]);
  let merged: MultiPolygon;
  try {
    merged = union(polygons[0], ...polygons.slice(1));
  } catch {
    return reject("invalid-geometry");
  }
  if (merged.length !== 1) return reject("multiple-parts");
  if (merged[0].length !== 1) return reject("holes");

  const points = flattenRing(merged[0][0]);
  if (points.length < 6) return reject("invalid-geometry");
  if (points.length / 2 > MAX_UNION_VERTICES) {
    return reject("too-many-vertices");
  }
  if (!pointsWithinRect(points, mapRect)) return reject("outside-map");

  const base = shapes[0];
  const areaKey = [...areaKeys][0];
  return {
    ok: true,
    shape: {
      kind: "polygon",
      points,
      fill: getShapeColor(base),
      name: areaKey && !base.areaId ? areaKey : base.name,
      areaId: base.areaId,
      doors: [],
    },
    removedIds: shapes.map((shape) => shape.id),
  };
};

export const unionRejectionMessage = (reason: UnionRejection): string => {
  const messages: Record<UnionRejection, string> = {
    "not-enough-shapes": "Selecciona al menos dos figuras para unir.",
    "open-shape": "Las líneas abiertas no se pueden unir.",
    "doors-present": "Quita las puertas de las figuras antes de unirlas.",
    "area-conflict": "Solo se pueden unir figuras con una única área o sin áreas.",
    "invalid-geometry": "No se pudo calcular la unión de las figuras.",
    "multiple-parts": "La unión crearía islas separadas. Ajusta las figuras e inténtalo de nuevo.",
    holes: "La unión crearía huecos. Ajusta las figuras e inténtalo de nuevo.",
    "too-many-vertices": `La unión supera los ${MAX_UNION_VERTICES} vértices permitidos.`,
    "outside-map": "La unión quedaría fuera de los límites del mapa.",
  };
  return messages[reason];
};

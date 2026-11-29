import { normalizeDoors } from "./doors";
import {
  getCombinedBounds,
  pointsWithinRect,
  scalePointsFromAnchor,
  type Rect,
} from "./geometry";
import type { Shape } from "./types";

export const MIN_RESIZE_SIZE = 12;

export type ResizeRejection =
  | "no-selection"
  | "invalid-size"
  | "degenerate-axis"
  | "invalid-geometry"
  | "outside-map";

export type ResizeResult =
  | { ok: true; shapes: Shape[] }
  | { ok: false; reason: ResizeRejection };

const reject = (reason: ResizeRejection): ResizeResult => ({ ok: false, reason });

export const resizeShapesToSize = (
  shapes: readonly Shape[],
  width: number,
  height: number,
  mapRect: Rect
): ResizeResult => {
  if (shapes.length === 0) return reject("no-selection");
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width < MIN_RESIZE_SIZE ||
    height < MIN_RESIZE_SIZE
  ) {
    return reject("invalid-size");
  }

  const bounds = getCombinedBounds(shapes.map((shape) => shape.points));
  const currentWidth = bounds.maxX - bounds.minX;
  const currentHeight = bounds.maxY - bounds.minY;
  if (currentWidth <= 0 || currentHeight <= 0) return reject("degenerate-axis");

  const scaleX = width / currentWidth;
  const scaleY = height / currentHeight;
  if (!Number.isFinite(scaleX) || !Number.isFinite(scaleY)) {
    return reject("invalid-geometry");
  }

  const anchor = { x: bounds.minX, y: bounds.minY };
  const resized = shapes.map((shape) => {
    const points = scalePointsFromAnchor(shape.points, anchor, scaleX, scaleY);
    return {
      ...shape,
      points,
      doors: shape.doors
        ? normalizeDoors(shape.doors, points, shape.kind)
        : shape.doors,
    };
  });

  const expectedCount = shapes.reduce((total, shape) => total + shape.points.length, 0);
  const allPoints = resized.flatMap((shape) => shape.points);
  if (
    allPoints.length !== expectedCount ||
    allPoints.some((value) => !Number.isFinite(value))
  ) {
    return reject("invalid-geometry");
  }
  if (!pointsWithinRect(allPoints, mapRect)) return reject("outside-map");

  return { ok: true, shapes: resized };
};

export const resizeRejectionMessage = (reason: ResizeRejection): string => {
  const messages: Record<ResizeRejection, string> = {
    "no-selection": "Selecciona al menos una figura para ajustar su tamaño.",
    "invalid-size": `El ancho y el alto deben ser números de al menos ${MIN_RESIZE_SIZE} px.`,
    "degenerate-axis": "No se puede ajustar una figura sin anchura o sin altura.",
    "invalid-geometry": "No se pudo calcular el nuevo tamaño de la selección.",
    "outside-map": "El nuevo tamaño quedaría fuera de los límites del mapa.",
  };
  return messages[reason];
};

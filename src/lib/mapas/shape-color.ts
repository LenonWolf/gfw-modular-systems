import type { Shape } from "./types";

export const DEFAULT_SHAPE_COLOR = "#315C48";

export const getShapeColor = (shape: Shape): string =>
  shape.fill ?? DEFAULT_SHAPE_COLOR;

export const withShapeColor = (
  shapes: Shape[],
  ids: readonly number[],
  color: string
): Shape[] => {
  const selected = new Set(ids);
  if (selected.size === 0) return shapes;

  return shapes.map((shape) =>
    selected.has(shape.id) ? { ...shape, fill: color } : shape
  );
};

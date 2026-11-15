import { getBounds, type Rect } from "./geometry";
import type { ShapeKind } from "./types";

export type LabelInput = {
  kind: ShapeKind;
  points: number[];
  name?: string;
};

export type LabelLayout = {
  visible: boolean;
  compact: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  maxLines: number;
  text: string;
};

const LABEL_PADDING = 6;
const MIN_LABEL_WIDTH = 44;
const MIN_LABEL_HEIGHT = 18;
const MIN_SHAPE_SIZE = 14;
const MIN_FONT_SIZE = 11;
const MAX_FONT_SIZE = 16;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const fitToRect = (
  x: number,
  y: number,
  width: number,
  height: number,
  rect: Rect
) => ({
  x: clamp(x, rect.x + 2, rect.x + rect.width - width - 2),
  y: clamp(y, rect.y + 2, rect.y + rect.height - height - 2),
  width,
  height,
});

const compactLayout = (
  input: LabelInput,
  rect: Rect
): LabelLayout => {
  const bounds = getBounds(input.points);
  const size = Math.min(
    28,
    Math.max(12, Math.min(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY))
  );
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;
  const placed = fitToRect(
    centerX - size / 2,
    centerY - size / 2,
    size,
    size,
    rect
  );
  const visible =
    bounds.maxX - bounds.minX >= MIN_SHAPE_SIZE &&
    bounds.maxY - bounds.minY >= MIN_SHAPE_SIZE;

  return {
    visible,
    compact: true,
    ...placed,
    fontSize: clamp(Math.round(size * 0.5), 9, 14),
    maxLines: 1,
    text: (input.name ?? "").trim().slice(0, 1).toUpperCase(),
  };
};

const lineLayout = (input: LabelInput, rect: Rect): LabelLayout => {
  const points = input.points;
  const last = points.length - 2;
  const mid = {
    x: (points[0] + points[last]) / 2,
    y: (points[1] + points[last + 1]) / 2,
  };
  const dx = points[last] - points[0];
  const dy = points[last + 1] - points[1];
  const length = Math.hypot(dx, dy) || 1;
  let normalX = -dy / length;
  let normalY = dx / length;
  if (normalY > 0) {
    normalX = -normalX;
    normalY = -normalY;
  }

  const text = (input.name ?? "").trim();
  const width = clamp(text.length * 8 + 18, 54, 190);
  const height = 24;
  const offset = 18;
  const placed = fitToRect(
    mid.x + normalX * offset - width / 2,
    mid.y + normalY * offset - height / 2,
    width,
    height,
    rect
  );

  return {
    visible: true,
    compact: false,
    ...placed,
    fontSize: 13,
    maxLines: 1,
    text,
  };
};

export const getLabelLayout = (
  input: LabelInput,
  mapRect: Rect
): LabelLayout => {
  if (!(input.name ?? "").trim()) {
    return {
      visible: false,
      compact: false,
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      fontSize: MIN_FONT_SIZE,
      maxLines: 1,
      text: "",
    };
  }

  if (input.kind === "line") {
    return lineLayout(input, mapRect);
  }

  const bounds = getBounds(input.points);
  const shapeWidth = bounds.maxX - bounds.minX;
  const shapeHeight = bounds.maxY - bounds.minY;
  const padding = Math.min(
    LABEL_PADDING,
    Math.max(2, Math.min(shapeWidth, shapeHeight) * 0.08)
  );
  const innerWidth = shapeWidth - padding * 2;
  const innerHeight = shapeHeight - padding * 2;

  if (innerWidth < MIN_LABEL_WIDTH || innerHeight < MIN_LABEL_HEIGHT) {
    return compactLayout(input, mapRect);
  }

  let x = bounds.minX + padding;
  let y = bounds.minY + padding;
  let width = innerWidth;
  let height = innerHeight;

  if (input.kind === "triangle") {
    x = bounds.minX + shapeWidth * 0.17;
    width = shapeWidth * 0.66;
    y = bounds.minY + shapeHeight * 0.48;
    height = bounds.maxY - padding - y;
  }

  const maxLines = height >= 34 ? 2 : 1;
  const fontSize = clamp(
    Math.floor(height / (maxLines === 2 ? 2.4 : 1.55)),
    MIN_FONT_SIZE,
    MAX_FONT_SIZE
  );

  if (width < MIN_LABEL_WIDTH || height < MIN_LABEL_HEIGHT) {
    return compactLayout(input, mapRect);
  }

  const placed = fitToRect(x, y, width, height, mapRect);

  return {
    visible: true,
    compact: false,
    ...placed,
    fontSize,
    maxLines,
    text: (input.name ?? "").trim(),
  };
};

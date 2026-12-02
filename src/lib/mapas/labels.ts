import {
  getBounds,
  getCentroid,
  pointInPolygon,
  rectInsidePolygon,
  type Point,
  type Rect,
} from "./geometry";
import type { ShapeKind } from "./types";

export type LabelInput = {
  kind: ShapeKind;
  points: number[];
  name?: string;
};

export type LabelLayout = {
  visible: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  maxLines: number;
  text: string;
  lines: string[];
};

const HORIZONTAL_PADDING = 7;
const VERTICAL_PADDING = 4;
const SHAPE_MARGIN = 3;
const LINE_HEIGHT = 1.2;
const MIN_FONT_SIZE = 11;
const MAX_FONT_SIZE = 16;
const MIN_LABEL_WIDTH = 24;
const MAX_LABEL_WIDTH = 220;
const MAX_LINES = 2;
const CHAR_WIDTH_RATIO = 0.7;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const measureText = (text: string, fontSize: number) =>
  Math.ceil(text.length * fontSize * CHAR_WIDTH_RATIO);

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

const hiddenLayout = (): LabelLayout => ({
  visible: false,
  x: 0,
  y: 0,
  width: 0,
  height: 0,
  fontSize: MIN_FONT_SIZE,
  maxLines: 1,
  text: "",
  lines: [],
});

const wrapText = (
  text: string,
  fontSize: number,
  maxWidth: number,
  maxLines: number
) => {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (measureText(candidate, fontSize) <= maxWidth) {
      current = candidate;
      continue;
    }

    if (!current || measureText(word, fontSize) > maxWidth) return null;
    lines.push(current);
    if (lines.length >= maxLines) return null;
    current = word;
  }

  if (current) lines.push(current);
  return lines.length > 0 && lines.length <= maxLines ? lines : null;
};

const fitText = (
  text: string,
  fontSize: number,
  maxTextWidth: number,
  maxLines: number
): { lines: string[]; width: number; height: number } | null => {
  if (maxTextWidth < 1) return null;

  const lines = wrapText(text, fontSize, maxTextWidth, maxLines);
  if (!lines) return null;

  const textWidth = Math.max(
    ...lines.map((line) => measureText(line, fontSize))
  );
  return {
    lines,
    width: textWidth + HORIZONTAL_PADDING * 2,
    height: Math.ceil(lines.length * fontSize * LINE_HEIGHT) +
      VERTICAL_PADDING * 2,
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
  const maxTextWidth = Math.min(
    MAX_LABEL_WIDTH - HORIZONTAL_PADDING * 2,
    rect.width - HORIZONTAL_PADDING * 2 - 4
  );
  if (maxTextWidth < MIN_LABEL_WIDTH) return hiddenLayout();

  for (let fontSize = MAX_FONT_SIZE; fontSize >= MIN_FONT_SIZE; fontSize -= 1) {
    const fit = fitText(text, fontSize, maxTextWidth, 1);
    if (!fit || fit.width > rect.width - 4 || fit.height > rect.height - 4) {
      continue;
    }

    const placed = fitToRect(
      mid.x + normalX * 18 - fit.width / 2,
      mid.y + normalY * 18 - fit.height / 2,
      fit.width,
      fit.height,
      rect
    );

    return {
      visible: true,
      ...placed,
      fontSize,
      maxLines: 1,
      text,
      lines: fit.lines,
    };
  }

  return hiddenLayout();
};

const getLabelCenters = (points: number[]): Point[] => {
  const bounds = getBounds(points);
  const centers: Point[] = [];
  const seen = new Set<string>();

  const add = (point: Point) => {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
    if (!pointInPolygon(point, points)) return;

    const key = `${Math.round(point.x * 100)}:${Math.round(point.y * 100)}`;
    if (seen.has(key)) return;
    seen.add(key);
    centers.push(point);
  };

  add(getCentroid(points));
  add({
    x: (bounds.minX + bounds.maxX) / 2,
    y: (bounds.minY + bounds.maxY) / 2,
  });

  for (const ratioY of [0.35, 0.5, 0.65, 0.2, 0.8]) {
    for (const ratioX of [0.35, 0.5, 0.65, 0.2, 0.8]) {
      add({
        x: bounds.minX + (bounds.maxX - bounds.minX) * ratioX,
        y: bounds.minY + (bounds.maxY - bounds.minY) * ratioY,
      });
    }
  }

  return centers;
};

const rectWithinRect = (rect: Rect, outer: Rect) =>
  rect.x >= outer.x &&
  rect.y >= outer.y &&
  rect.x + rect.width <= outer.x + outer.width &&
  rect.y + rect.height <= outer.y + outer.height;

export const getLabelLayout = (
  input: LabelInput,
  mapRect: Rect
): LabelLayout => {
  const text = (input.name ?? "").trim();
  if (!text) return hiddenLayout();

  if (input.kind === "line") {
    return lineLayout(input, mapRect);
  }

  if (Math.floor(input.points.length / 2) < 3) return hiddenLayout();

  const bounds = getBounds(input.points);
  const shapeWidth = bounds.maxX - bounds.minX;
  const shapeHeight = bounds.maxY - bounds.minY;
  const availableWidth = Math.min(
    MAX_LABEL_WIDTH,
    shapeWidth - SHAPE_MARGIN * 2
  );
  const availableHeight = shapeHeight - SHAPE_MARGIN * 2;

  if (availableWidth < MIN_LABEL_WIDTH || availableHeight < MIN_FONT_SIZE) {
    return hiddenLayout();
  }

  const centers = getLabelCenters(input.points);
  if (!centers.length) return hiddenLayout();

  const maxTextWidth = availableWidth - HORIZONTAL_PADDING * 2;
  const textWidthLimits = [1, 0.8, 0.65, 0.5]
    .map((ratio) => maxTextWidth * ratio)
    .filter((width, index, values) => width >= 6 && values.indexOf(width) === index);

  for (let fontSize = MAX_FONT_SIZE; fontSize >= MIN_FONT_SIZE; fontSize -= 1) {
    for (const limit of textWidthLimits) {
      const fit = fitText(text, fontSize, limit, MAX_LINES);
      if (!fit || fit.width > availableWidth || fit.height > availableHeight) {
        continue;
      }

      for (const center of centers) {
        const rect = {
          x: center.x - fit.width / 2,
          y: center.y - fit.height / 2,
          width: fit.width,
          height: fit.height,
        };
        if (!rectWithinRect(rect, mapRect)) continue;
        if (!rectInsidePolygon(rect, input.points)) continue;

        return {
          visible: true,
          ...rect,
          fontSize,
          maxLines: fit.lines.length,
          text,
          lines: fit.lines,
        };
      }
    }
  }

  return hiddenLayout();
};

export type Point = { x: number; y: number };

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Bounds = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

export type Guide = {
  orientation: "v" | "h";
  position: number;
};

export const GRID_SIZE = 20;
export const SNAP_DISTANCE = 10;
export const ROTATION_STEP = Math.PI / 12;
export const ROTATE_HANDLE_OFFSET = 28;

export type Viewport = {
  x: number;
  y: number;
  scale: number;
  width: number;
  height: number;
};

export type GridLines = {
  vertical: number[];
  horizontal: number[];
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export const getVisibleBounds = ({
  x,
  y,
  scale,
  width,
  height,
}: Viewport) => {
  const safeScale = scale === 0 ? 1 : scale;
  const cleanZero = (value: number) => (value === 0 ? 0 : value);

  return {
    left: cleanZero(-x / safeScale),
    top: cleanZero(-y / safeScale),
    right: cleanZero((width - x) / safeScale),
    bottom: cleanZero((height - y) / safeScale),
  };
};

export const getVisibleRect = (viewport: Viewport): Rect => {
  const bounds = getVisibleBounds(viewport);
  return {
    x: bounds.left,
    y: bounds.top,
    width: bounds.right - bounds.left,
    height: bounds.bottom - bounds.top,
  };
};

export const getGridLines = (
  viewport: Viewport,
  gridSize: number = GRID_SIZE,
  bounds?: Rect
): GridLines => {
  const visible = getVisibleBounds(viewport);
  const left = bounds ? Math.max(visible.left, bounds.x) : visible.left;
  const top = bounds ? Math.max(visible.top, bounds.y) : visible.top;
  const right = bounds
    ? Math.min(visible.right, bounds.x + bounds.width)
    : visible.right;
  const bottom = bounds
    ? Math.min(visible.bottom, bounds.y + bounds.height)
    : visible.bottom;

  if (left > right || top > bottom) {
    return { vertical: [], horizontal: [], left, top, right, bottom };
  }

  const startX = Math.floor(left / gridSize) * gridSize;
  const endX = Math.ceil(right / gridSize) * gridSize;
  const startY = Math.floor(top / gridSize) * gridSize;
  const endY = Math.ceil(bottom / gridSize) * gridSize;

  const vertical: number[] = [];
  for (let x = startX; x <= endX; x += gridSize) {
    vertical.push(x);
  }

  const horizontal: number[] = [];
  for (let y = startY; y <= endY; y += gridSize) {
    horizontal.push(y);
  }

  return { vertical, horizontal, left, top, right, bottom };
};

export const getBounds = (points: number[]) => {
  if (points.length < 2) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  }

  let minX = points[0];
  let maxX = points[0];
  let minY = points[1];
  let maxY = points[1];

  for (let i = 2; i < points.length; i += 2) {
    minX = Math.min(minX, points[i]);
    maxX = Math.max(maxX, points[i]);
    minY = Math.min(minY, points[i + 1]);
    maxY = Math.max(maxY, points[i + 1]);
  }

  return { minX, minY, maxX, maxY };
};

export const getCombinedBounds = (pointsList: number[][]): Bounds => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let hasPoints = false;

  for (const points of pointsList) {
    if (points.length < 2) continue;

    const bounds = getBounds(points);
    minX = Math.min(minX, bounds.minX);
    minY = Math.min(minY, bounds.minY);
    maxX = Math.max(maxX, bounds.maxX);
    maxY = Math.max(maxY, bounds.maxY);
    hasPoints = true;
  }

  if (!hasPoints) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  }

  return { minX, minY, maxX, maxY };
};

export const clampPointToRect = (point: Point, rect: Rect): Point => ({
  x: Math.min(rect.x + rect.width, Math.max(rect.x, point.x)),
  y: Math.min(rect.y + rect.height, Math.max(rect.y, point.y)),
});

export const rectIntersectsBounds = (rect: Rect, bounds: Bounds) =>
  bounds.minX <= rect.x + rect.width &&
  bounds.maxX >= rect.x &&
  bounds.minY <= rect.y + rect.height &&
  bounds.maxY >= rect.y;

export const pointsWithinRect = (points: number[], rect: Rect) => {
  const bounds = getBounds(points);
  return (
    bounds.minX >= rect.x &&
    bounds.maxX <= rect.x + rect.width &&
    bounds.minY >= rect.y &&
    bounds.maxY <= rect.y + rect.height
  );
};

const pointOnSegment = (point: Point, start: Point, end: Point) => {
  const cross =
    (point.x - start.x) * (end.y - start.y) -
    (point.y - start.y) * (end.x - start.x);
  if (Math.abs(cross) > 1e-7) return false;

  const dot =
    (point.x - start.x) * (end.x - start.x) +
    (point.y - start.y) * (end.y - start.y);
  if (dot < -1e-7) return false;

  const lengthSquared =
    (end.x - start.x) ** 2 + (end.y - start.y) ** 2;
  return dot <= lengthSquared + 1e-7;
};

export const pointInPolygon = (point: Point, points: number[]) => {
  const count = Math.floor(points.length / 2);
  if (count < 3) return false;

  let inside = false;
  for (let index = 0, previous = count - 1; index < count; previous = index++) {
    const start = {
      x: points[previous * 2],
      y: points[previous * 2 + 1],
    };
    const end = { x: points[index * 2], y: points[index * 2 + 1] };

    if (pointOnSegment(point, start, end)) return true;

    const intersects =
      start.y > point.y !== end.y > point.y &&
      point.x <
        ((end.x - start.x) * (point.y - start.y)) / (end.y - start.y) +
          start.x;
    if (intersects) inside = !inside;
  }
  return inside;
};

export const rectInsidePolygon = (rect: Rect, points: number[]) => {
  if (Math.floor(points.length / 2) < 3) return false;

  const right = rect.x + rect.width;
  const bottom = rect.y + rect.height;
  const corners = [
    { x: rect.x, y: rect.y },
    { x: right, y: rect.y },
    { x: right, y: bottom },
    { x: rect.x, y: bottom },
  ];
  if (corners.some((corner) => !pointInPolygon(corner, points))) {
    return false;
  }
  if (
    !pointInPolygon(
      { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
      points
    )
  ) {
    return false;
  }

  const spacing = Math.max(4, Math.min(rect.width, rect.height) / 4);
  const horizontalSamples = Math.max(1, Math.ceil(rect.width / spacing));
  const verticalSamples = Math.max(1, Math.ceil(rect.height / spacing));

  for (let index = 0; index <= horizontalSamples; index += 1) {
    const x = rect.x + (rect.width * index) / horizontalSamples;
    if (!pointInPolygon({ x, y: rect.y }, points)) return false;
    if (!pointInPolygon({ x, y: bottom }, points)) return false;
  }

  for (let index = 0; index <= verticalSamples; index += 1) {
    const y = rect.y + (rect.height * index) / verticalSamples;
    if (!pointInPolygon({ x: rect.x, y }, points)) return false;
    if (!pointInPolygon({ x: right, y }, points)) return false;
  }

  return true;
};

export const clampTranslationToBounds = ({
  points,
  dx,
  dy,
  rect,
}: {
  points: number[];
  dx: number;
  dy: number;
  rect: Rect;
}) => {
  const bounds = getBounds(points);
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;

  let nextDx = dx;
  let nextDy = dy;

  if (width <= rect.width) {
    if (bounds.minX + dx < rect.x) {
      nextDx = rect.x - bounds.minX;
    } else if (bounds.maxX + dx > rect.x + rect.width) {
      nextDx = rect.x + rect.width - bounds.maxX;
    }
  }

  if (height <= rect.height) {
    if (bounds.minY + dy < rect.y) {
      nextDy = rect.y - bounds.minY;
    } else if (bounds.maxY + dy > rect.y + rect.height) {
      nextDy = rect.y + rect.height - bounds.maxY;
    }
  }

  return { dx: nextDx, dy: nextDy };
};

export const getCentroid = (points: number[]): Point => {
  const count = Math.floor(points.length / 2);
  if (count === 0) return { x: 0, y: 0 };

  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < points.length; i += 2) {
    sumX += points[i];
    sumY += points[i + 1];
  }

  return { x: sumX / count, y: sumY / count };
};

export const getMaxRadius = (points: number[], center: Point) => {
  let radius = 0;
  for (let i = 0; i < points.length; i += 2) {
    const distance = Math.hypot(points[i] - center.x, points[i + 1] - center.y);
    radius = Math.max(radius, distance);
  }
  return radius;
};

export const rotatePoint = (
  point: Point,
  center: Point,
  angleRad: number
): Point => {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const dx = point.x - center.x;
  const dy = point.y - center.y;

  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
};

export const rotatePoints = (
  points: number[],
  center: Point,
  angleRad: number
) => {
  const rotated: number[] = [];
  for (let i = 0; i < points.length; i += 2) {
    const point = rotatePoint(
      { x: points[i], y: points[i + 1] },
      center,
      angleRad
    );
    rotated.push(point.x, point.y);
  }
  return rotated;
};

export const getRotationHandlePosition = (
  points: number[],
  rotation: number
): Point => {
  const center = getCentroid(points);
  const radius = getMaxRadius(points, center) + ROTATE_HANDLE_OFFSET;
  return rotatePoint({ x: center.x, y: center.y - radius }, center, rotation);
};

export type ScaleHandle =
  | "nw" | "n" | "ne"
  | "e" | "se" | "s"
  | "sw" | "w";

export const scalePointsFromAnchor = (
  points: number[],
  anchor: Point,
  scaleX: number,
  scaleY: number
) => {
  const next: number[] = [];
  for (let i = 0; i < points.length; i += 2) {
    next.push(
      anchor.x + (points[i] - anchor.x) * scaleX,
      anchor.y + (points[i + 1] - anchor.y) * scaleY
    );
  }
  return next;
};

export const getScaleHandlePoint = (bounds: Bounds, handle: ScaleHandle): Point => {
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  switch (handle) {
    case "nw": return { x: bounds.minX, y: bounds.minY };
    case "n": return { x: cx, y: bounds.minY };
    case "ne": return { x: bounds.maxX, y: bounds.minY };
    case "e": return { x: bounds.maxX, y: cy };
    case "se": return { x: bounds.maxX, y: bounds.maxY };
    case "s": return { x: cx, y: bounds.maxY };
    case "sw": return { x: bounds.minX, y: bounds.maxY };
    case "w": return { x: bounds.minX, y: cy };
  }
};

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

type AxisSnap = {
  diff: number;
  target: number;
  fromShape: boolean;
};

type SnapOptions = {
  points: number[];
  dx: number;
  dy: number;
  others: number[][];
  threshold: number;
  enabled?: boolean;
};

export type SnapResult = {
  dx: number;
  dy: number;
  guides: Guide[];
};

const pickClosest = (
  current: AxisSnap | null,
  candidate: AxisSnap
): AxisSnap => {
  if (!current || Math.abs(candidate.diff) < Math.abs(current.diff)) {
    return candidate;
  }
  return current;
};

const findShapeSnap = (
  moved: Point[],
  others: number[][],
  threshold: number,
  axis: "x" | "y"
): AxisSnap | null => {
  let best: AxisSnap | null = null;

  for (const other of others) {
    for (let i = 0; i < other.length; i += 2) {
      const target = axis === "x" ? other[i] : other[i + 1];

      for (const point of moved) {
        const value = axis === "x" ? point.x : point.y;
        const diff = target - value;

        if (Math.abs(diff) <= threshold) {
          best = pickClosest(best, { diff, target, fromShape: true });
        }
      }
    }
  }

  return best;
};

const findGridSnap = (
  moved: Point[],
  threshold: number,
  axis: "x" | "y"
): AxisSnap | null => {
  if (moved.length === 0) return null;

  let sum = 0;
  for (const point of moved) {
    sum += axis === "x" ? point.x : point.y;
  }

  const value = sum / moved.length;
  const target = Math.round(value / GRID_SIZE) * GRID_SIZE;
  const diff = target - value;

  if (Math.abs(diff) > threshold) return null;

  return { diff, target, fromShape: false };
};

const findAxisSnap = (
  moved: Point[],
  others: number[][],
  threshold: number,
  axis: "x" | "y"
) => {
  return (
    findShapeSnap(moved, others, threshold, axis) ??
    findGridSnap(moved, threshold, axis)
  );
};

export const snapTranslation = ({
  points,
  dx,
  dy,
  others,
  threshold,
  enabled = true,
}: SnapOptions): SnapResult => {
  if (!enabled) {
    return { dx, dy, guides: [] };
  }

  const moved: Point[] = [];
  for (let i = 0; i < points.length; i += 2) {
    moved.push({ x: points[i] + dx, y: points[i + 1] + dy });
  }

  const snapX = findAxisSnap(moved, others, threshold, "x");
  const snapY = findAxisSnap(moved, others, threshold, "y");

  const guides: Guide[] = [];
  if (snapX?.fromShape) {
    guides.push({ orientation: "v", position: snapX.target });
  }
  if (snapY?.fromShape) {
    guides.push({ orientation: "h", position: snapY.target });
  }

  return {
    dx: dx + (snapX?.diff ?? 0),
    dy: dy + (snapY?.diff ?? 0),
    guides,
  };
};

type SnapVertexOptions = {
  point: Point;
  others: number[][];
  threshold: number;
  enabled?: boolean;
};

export type SnapVertexResult = Point & { guides: Guide[] };

export const snapVertex = ({
  point,
  others,
  threshold,
  enabled = true,
}: SnapVertexOptions): SnapVertexResult => {
  const result = snapTranslation({
    points: [point.x, point.y],
    dx: 0,
    dy: 0,
    others,
    threshold,
    enabled,
  });

  return {
    x: point.x + result.dx,
    y: point.y + result.dy,
    guides: result.guides,
  };
};

export const snapPoint = snapVertex;

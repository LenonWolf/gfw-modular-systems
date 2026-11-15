import { GRID_SIZE, getBounds, type Guide, type Point } from "./geometry";

export type SnapKind = "figure" | "grid";

export type SnapAxis = "x" | "y";

export type SnapCandidate = {
  axis: SnapAxis;
  position: number;
  diff: number;
  kind: SnapKind;
};

export type SnapLock = {
  position: number;
  diff: number;
  kind: SnapKind;
};

export type SnapSession = {
  x: SnapLock | null;
  y: SnapLock | null;
  gridThresholdFactor: number;
};

export type SnapMode = "translation" | "vertex";

export type SnapResult = {
  dx: number;
  dy: number;
  guides: Guide[];
};

export type SnapOptions = {
  points: number[];
  dx: number;
  dy: number;
  others: number[][];
  threshold: number;
  enabled?: boolean;
};

export const SNAP_RELEASE_FACTOR = 1.6;
export const SNAP_SWITCH_MARGIN = 3;
export const GRID_SNAP_FACTOR = 0.65;

export const createSnapSession = (
  gridThresholdFactor = GRID_SNAP_FACTOR
): SnapSession => ({ x: null, y: null, gridThresholdFactor });

export const clearSnapSession = (session: SnapSession) => {
  session.x = null;
  session.y = null;
};

const uniqueValues = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const result: number[] = [];

  for (const value of sorted) {
    const last = result[result.length - 1];
    if (last === undefined || Math.abs(value - last) > 0.25) {
      result.push(value);
    }
  }

  return result;
};

const pointValue = (point: Point, axis: SnapAxis) =>
  axis === "x" ? point.x : point.y;

const figureTargets = (
  others: number[][],
  axis: SnapAxis,
  mode: SnapMode
): number[] => {
  const targets: number[] = [];

  for (const points of others) {
    if (points.length < 2) continue;

    const bounds = getBounds(points);
    const min = axis === "x" ? bounds.minX : bounds.minY;
    const max = axis === "x" ? bounds.maxX : bounds.maxY;
    targets.push(min, (min + max) / 2, max);

    if (mode === "vertex") {
      for (let index = 0; index < points.length; index += 2) {
        targets.push(axis === "x" ? points[index] : points[index + 1]);
      }
    }
  }

  return uniqueValues(targets);
};

const movedValues = (
  moved: Point[],
  axis: SnapAxis,
  mode: SnapMode
): number[] => {
  if (mode === "vertex" || moved.length <= 1) {
    return moved.map((point) => pointValue(point, axis));
  }

  let min = pointValue(moved[0], axis);
  let max = min;

  for (const point of moved) {
    const value = pointValue(point, axis);
    min = Math.min(min, value);
    max = Math.max(max, value);
  }

  return uniqueValues([min, (min + max) / 2, max]);
};

const average = (values: number[]) =>
  values.reduce((total, value) => total + value, 0) / values.length;

type AxisCandidate = {
  position: number;
  diff: number;
};

const nearestFigureCandidate = (
  values: number[],
  targets: number[],
  threshold: number
): AxisCandidate | null => {
  let best: AxisCandidate | null = null;

  for (const target of targets) {
    for (const value of values) {
      const diff = target - value;

      if (
        Math.abs(diff) <= threshold &&
        (!best || Math.abs(diff) < Math.abs(best.diff))
      ) {
        best = { position: target, diff };
      }
    }
  }

  return best;
};

const nearestActiveCandidate = (
  values: number[],
  lock: SnapLock,
  releaseThreshold: number
): AxisCandidate | null => {
  let best: AxisCandidate | null = null;

  for (const value of values) {
    const diff = lock.position - value;

    if (
      Math.abs(diff) <= releaseThreshold &&
      (!best || Math.abs(diff) < Math.abs(best.diff))
    ) {
      best = { position: lock.position, diff };
    }
  }

  return best;
};

const resolveAxis = ({
  values,
  targets,
  threshold,
  active,
  gridValue,
  gridThreshold,
}: {
  values: number[];
  targets: number[];
  threshold: number;
  active: SnapLock | null;
  gridValue: number;
  gridThreshold: number;
}): SnapLock | null => {
  const figure = nearestFigureCandidate(values, targets, threshold);

  if (active?.kind === "figure") {
    const retained = nearestActiveCandidate(
      values,
      active,
      threshold * SNAP_RELEASE_FACTOR
    );

    if (retained) {
      const switchTarget =
        figure &&
        figure.position !== active.position &&
        Math.abs(figure.diff) + SNAP_SWITCH_MARGIN < Math.abs(retained.diff);

      return switchTarget && figure
        ? { ...figure, kind: "figure" }
        : { ...retained, kind: "figure" };
    }
  }

  if (figure) {
    return { ...figure, kind: "figure" };
  }

  if (gridThreshold <= 0) return null;

  const gridTarget = Math.round(gridValue / GRID_SIZE) * GRID_SIZE;
  const diff = gridTarget - gridValue;

  return Math.abs(diff) <= gridThreshold
    ? { position: gridTarget, diff, kind: "grid" }
    : null;
};

const snapWithSession = (
  session: SnapSession,
  {
    points,
    dx,
    dy,
    others,
    threshold,
    enabled = true,
  }: SnapOptions,
  mode: SnapMode
): SnapResult => {
  if (!enabled) {
    clearSnapSession(session);
    return { dx, dy, guides: [] };
  }

  const moved: Point[] = [];
  for (let index = 0; index < points.length; index += 2) {
    moved.push({ x: points[index] + dx, y: points[index + 1] + dy });
  }

  if (moved.length === 0) {
    return { dx, dy, guides: [] };
  }

  const valuesX = movedValues(moved, "x", mode);
  const valuesY = movedValues(moved, "y", mode);
  const gridX = average(moved.map((point) => point.x));
  const gridY = average(moved.map((point) => point.y));

  const lockX = resolveAxis({
    values: valuesX,
    targets: figureTargets(others, "x", mode),
    threshold,
    active: session.x,
    gridValue: gridX,
    gridThreshold: threshold * session.gridThresholdFactor,
  });
  const lockY = resolveAxis({
    values: valuesY,
    targets: figureTargets(others, "y", mode),
    threshold,
    active: session.y,
    gridValue: gridY,
    gridThreshold: threshold * session.gridThresholdFactor,
  });

  session.x = lockX;
  session.y = lockY;

  const guides: Guide[] = [];
  if (lockX?.kind === "figure") {
    guides.push({ orientation: "v", position: lockX.position });
  }
  if (lockY?.kind === "figure") {
    guides.push({ orientation: "h", position: lockY.position });
  }

  return {
    dx: dx + (lockX?.diff ?? 0),
    dy: dy + (lockY?.diff ?? 0),
    guides,
  };
};

export const snapTranslationWithSession = (
  session: SnapSession,
  options: SnapOptions
) => snapWithSession(session, options, "translation");

export const snapVertexWithSession = (
  session: SnapSession,
  options: SnapOptions
) => snapWithSession(session, options, "vertex");

export const snapTranslation = (options: SnapOptions): SnapResult =>
  snapTranslationWithSession(createSnapSession(1), options);

export type SnapVertexOptions = {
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
  const result = snapVertexWithSession(createSnapSession(1), {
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

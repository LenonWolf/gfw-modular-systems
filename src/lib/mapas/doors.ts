import type { Point } from "./geometry";
import type { Door, Shape, ShapeKind } from "./types";

export type { Door };

export const DOOR_DEFAULT_WIDTH = 40;
export const DOOR_MIN_WIDTH = 8;
export const DOOR_MAX_WIDTH = 500;
export const DOOR_MAX_PER_SHAPE = 40;

const EPSILON = 0.5;

export type DoorTarget = { edge: number; offset: number; width: number };

export type DoorPlacementStatus =
  | "valid"
  | "outside"
  | "closed-only"
  | "short-edge"
  | "overlap"
  | "max";

export type DoorPlacement = {
  shapeId: number | null;
  target: DoorTarget | null;
  status: DoorPlacementStatus;
};

type PlacementShape = Pick<Shape, "id" | "kind" | "points" | "doors">;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const isClosed = (kind: ShapeKind) => kind !== "line";

export const getVertexCount = (points: number[]) =>
  Math.floor(points.length / 2);

export const getEdge = (points: number[], edge: number) => {
  const count = getVertexCount(points);
  if (count < 3) return null;
  const index = ((edge % count) + count) % count;
  const next = (index + 1) % count;
  const start = { x: points[index * 2], y: points[index * 2 + 1] };
  const end = { x: points[next * 2], y: points[next * 2 + 1] };
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (length < EPSILON) return null;
  return { index, start, end, length, dir: { x: dx / length, y: dy / length } };
};

export const getDoorSpan = (points: number[], door: Door) => {
  const edge = getEdge(points, door.edge);
  if (!edge) return null;
  const width = clamp(door.width, DOOR_MIN_WIDTH, edge.length);
  const offset = clamp(door.offset, 0, Math.max(0, edge.length - width));
  return { edge, width, offset };
};

const polygonCentroid = (points: number[]): Point => {
  const count = getVertexCount(points);
  if (count === 0) return { x: 0, y: 0 };
  let x = 0;
  let y = 0;
  for (let index = 0; index < count; index += 1) {
    x += points[index * 2];
    y += points[index * 2 + 1];
  }
  return { x: x / count, y: y / count };
};

export const getDoorVisual = (points: number[], door: Door) => {
  const span = getDoorSpan(points, door);
  if (!span) return null;
  const { edge, width, offset } = span;
  const hinge = {
    x: edge.start.x + edge.dir.x * offset,
    y: edge.start.y + edge.dir.y * offset,
  };
  const end = {
    x: edge.start.x + edge.dir.x * (offset + width),
    y: edge.start.y + edge.dir.y * (offset + width),
  };
  const left = { x: -edge.dir.y, y: edge.dir.x };
  const centroid = polygonCentroid(points);
  const cross =
    edge.dir.x * (centroid.y - hinge.y) -
    edge.dir.y * (centroid.x - hinge.x);
  const inner = cross >= 0 ? left : { x: -left.x, y: -left.y };
  const leaf = door.swing === 1 ? inner : { x: -inner.x, y: -inner.y };
  const tip = {
    x: hinge.x + leaf.x * width,
    y: hinge.y + leaf.y * width,
  };
  return { hinge, end, tip, width, edge, leaf, inner };
};

export const doorArcPath = (
  hinge: Point,
  radius: number,
  from: Point,
  to: Point
) => {
  const startAngle = Math.atan2(from.y - hinge.y, from.x - hinge.x);
  const endAngle = Math.atan2(to.y - hinge.y, to.x - hinge.x);
  let delta = endAngle - startAngle;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  const largeArc = Math.abs(delta) > Math.PI ? 1 : 0;
  const sweep = delta > 0 ? 1 : 0;
  const start = {
    x: hinge.x + Math.cos(startAngle) * radius,
    y: hinge.y + Math.sin(startAngle) * radius,
  };
  const finish = {
    x: hinge.x + Math.cos(startAngle + delta) * radius,
    y: hinge.y + Math.sin(startAngle + delta) * radius,
  };
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} ${sweep} ${finish.x} ${finish.y}`;
};

export const doorsOverlap = (
  a: Door,
  b: Door,
  points: number[]
) => {
  if (a.id === b.id || a.edge !== b.edge) return false;
  const spanA = getDoorSpan(points, a);
  const spanB = getDoorSpan(points, b);
  if (!spanA || !spanB) return false;
  const startA = spanA.offset;
  const endA = spanA.offset + spanA.width;
  const startB = spanB.offset;
  const endB = spanB.offset + spanB.width;
  return startA < endB - EPSILON && startB < endA - EPSILON;
};

const pointInPolygon = (point: Point, points: number[]) => {
  const count = getVertexCount(points);
  let inside = false;
  for (let index = 0, previous = count - 1; index < count; previous = index++) {
    const xi = points[index * 2];
    const yi = points[index * 2 + 1];
    const xj = points[previous * 2];
    const yj = points[previous * 2 + 1];
    const intersects =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
};

export const findDoorTarget = (
  points: number[],
  point: Point,
  tolerance = 0
): DoorTarget | null => {
  const count = getVertexCount(points);
  if (count < 3) return null;

  const inside = pointInPolygon(point, points);
  let best: (DoorTarget & { distance: number }) | null = null;

  for (let edgeIndex = 0; edgeIndex < count; edgeIndex += 1) {
    const edge = getEdge(points, edgeIndex);
    if (!edge) continue;

    const relativeX = point.x - edge.start.x;
    const relativeY = point.y - edge.start.y;
    const projection = clamp(
      relativeX * edge.dir.x + relativeY * edge.dir.y,
      0,
      edge.length
    );
    const projectedX = edge.start.x + edge.dir.x * projection;
    const projectedY = edge.start.y + edge.dir.y * projection;
    const perpendicular = Math.hypot(
      point.x - projectedX,
      point.y - projectedY
    );

    if (!inside && perpendicular > tolerance + EPSILON) continue;

    const width = Math.min(DOOR_DEFAULT_WIDTH, edge.length);

    const offset = clamp(projection - width / 2, 0, edge.length - width);
    const cx = edge.start.x + edge.dir.x * (offset + width / 2);
    const cy = edge.start.y + edge.dir.y * (offset + width / 2);
    const distance = Math.hypot(point.x - cx, point.y - cy);

    if (!best || distance < best.distance) {
      best = { edge: edgeIndex, offset, width, distance };
    }
  }

  return best ? { edge: best.edge, offset: best.offset, width: best.width } : null;
};

let doorFallbackCounter = 0;

const randomId = () => {
  const webCrypto = globalThis.crypto;
  if (webCrypto) {
    if (typeof webCrypto.randomUUID === "function") {
      return webCrypto.randomUUID();
    }
    if (typeof webCrypto.getRandomValues === "function") {
      const buf = new Uint32Array(1);
      webCrypto.getRandomValues(buf);
      return `door-${Date.now()}-${buf[0]}`;
    }
  }
  doorFallbackCounter += 1;
  return `door-${Date.now()}-${doorFallbackCounter}`;
};

export const createDoor = (points: number[], target: DoorTarget): Door => ({
  id: randomId(),
  edge: target.edge,
  offset: target.offset,
  width: target.width,
  swing: 1,
});

export const canPlaceDoor = (
  points: number[],
  doors: Door[],
  target: DoorTarget
): Exclude<DoorPlacementStatus, "outside" | "closed-only"> => {
  const edge = getEdge(points, target.edge);
  if (!edge || target.width < DOOR_MIN_WIDTH || target.width > edge.length) {
    return "short-edge";
  }
  if (doors.length >= DOOR_MAX_PER_SHAPE) return "max";

  const candidate: Door = { id: "door-preview", ...target, swing: 1 };
  return doors.some((existing) => doorsOverlap(existing, candidate, points))
    ? "overlap"
    : "valid";
};

export const resolveDoorPlacement = (
  shapes: readonly PlacementShape[],
  point: Point,
  tolerance = 0
): DoorPlacement => {
  let hasClosedShape = false;

  for (let index = shapes.length - 1; index >= 0; index -= 1) {
    const shape = shapes[index];
    if (shape.kind === "line") continue;
    hasClosedShape = true;

    const target = findDoorTarget(shape.points, point, tolerance);
    if (!target) continue;

    return {
      shapeId: shape.id,
      target,
      status: canPlaceDoor(shape.points, shape.doors ?? [], target),
    };
  }

  return {
    shapeId: null,
    target: null,
    status: hasClosedShape ? "outside" : "closed-only",
  };
};

export const normalizeDoors = (
  value: unknown,
  points: number[],
  kind: ShapeKind
): Door[] => {
  if (!isClosed(kind) || !Array.isArray(value)) return [];
  const doors: Door[] = [];

  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const edge = Number(record.edge);
    const offset = Number(record.offset);
    const width = Number(record.width);
    const swing = Number(record.swing);
    if (
      !Number.isInteger(edge) ||
      edge < 0 ||
      edge >= getVertexCount(points) ||
      !Number.isFinite(offset) ||
      !Number.isFinite(width)
    ) {
      continue;
    }
    const door: Door = {
      id: typeof record.id === "string" && record.id ? record.id : randomId(),
      edge,
      offset: Math.max(0, offset),
      width: clamp(width, DOOR_MIN_WIDTH, DOOR_MAX_WIDTH),
      swing: swing === -1 ? -1 : 1,
    };
    const span = getDoorSpan(points, door);
    if (!span || span.width < DOOR_MIN_WIDTH) continue;
    door.offset = span.offset;
    door.width = span.width;
    if (doors.some((existing) => doorsOverlap(existing, door, points))) {
      continue;
    }
    doors.push(door);
    if (doors.length >= DOOR_MAX_PER_SHAPE) break;
  }

  return doors;
};

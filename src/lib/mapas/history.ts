import type { AreaRecord, Shape } from "./types";

export const MAP_HISTORY_LIMIT = 50;

export type MapHistorySnapshot = {
  shapes: Shape[];
  selection: number[];
  areas: AreaRecord[];
};

export function cloneArea(area: AreaRecord): AreaRecord {
  return {
    ...area,
    shape: { ...area.shape, points: [...area.shape.points] },
  };
}

export function createHistorySnapshot(
  shapes: Shape[],
  selection: number[],
  areas: AreaRecord[] = []
): MapHistorySnapshot {
  return {
    shapes: shapes.map((shape) => ({
      ...shape,
      points: [...shape.points],
      doors: shape.doors?.map((door) => ({ ...door })),
    })),
    selection: [...selection],
    areas: areas.map(cloneArea),
  };
}

export function pushHistorySnapshot(
  stack: MapHistorySnapshot[],
  snapshot: MapHistorySnapshot,
  limit = MAP_HISTORY_LIMIT
): MapHistorySnapshot[] {
  return [...stack, snapshot].slice(-Math.max(1, limit));
}

export function popHistorySnapshot(stack: MapHistorySnapshot[]): {
  snapshot: MapHistorySnapshot | null;
  rest: MapHistorySnapshot[];
} {
  if (stack.length === 0) return { snapshot: null, rest: stack };

  return {
    snapshot: stack[stack.length - 1],
    rest: stack.slice(0, -1),
  };
}

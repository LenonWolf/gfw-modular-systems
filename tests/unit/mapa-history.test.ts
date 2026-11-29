import { describe, expect, it } from "vitest";
import {
  createHistorySnapshot,
  popHistorySnapshot,
  pushHistorySnapshot,
} from "@/lib/mapas/history";
import type { AreaRecord, Shape } from "@/lib/mapas/types";

const createShape = (id: number): Shape => ({
  id,
  kind: "square",
  points: [10, 10, 20, 10, 20, 20, 10, 20],
  doors: [{ id: `door-${id}`, edge: 0, offset: 0.5, width: 12, swing: 1 }],
});

const createArea = (id: string): AreaRecord => ({
  id,
  name: "Sala",
  description: "Descripción",
  imageDataUrl: null,
  shape: { kind: "square", points: [10, 10, 20, 10, 20, 20, 10, 20] },
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

describe("mapa history", () => {
  it("crea copias profundas de figuras, puertas, selección y áreas", () => {
    const shapes = [createShape(1)];
    const selection = [1];
    const areas = [createArea("area-1")];
    const snapshot = createHistorySnapshot(shapes, selection, areas);

    shapes[0].points[0] = 99;
    shapes[0].doors![0].swing = -1;
    selection.push(2);
    areas[0].shape.points[0] = 88;

    expect(snapshot.shapes[0].points[0]).toBe(10);
    expect(snapshot.shapes[0].doors?.[0].swing).toBe(1);
    expect(snapshot.selection).toEqual([1]);
    expect(snapshot.areas[0].shape.points[0]).toBe(10);
  });

  it("limita la pila y conserva los cambios más recientes", () => {
    const first = createHistorySnapshot([createShape(1)], []);
    const second = createHistorySnapshot([createShape(2)], []);
    const third = createHistorySnapshot([createShape(3)], []);

    const stack = pushHistorySnapshot(
      pushHistorySnapshot(pushHistorySnapshot([], first, 2), second, 2),
      third,
      2
    );

    expect(stack.map((snapshot) => snapshot.shapes[0].id)).toEqual([2, 3]);
  });

  it("extrae el último snapshot y deja el resto intacto", () => {
    const first = createHistorySnapshot([createShape(1)], []);
    const second = createHistorySnapshot([createShape(2)], []);
    const stack = [first, second];

    const popped = popHistorySnapshot(stack);

    expect(popped.snapshot).toBe(second);
    expect(popped.rest).toEqual([first]);
    expect(popHistorySnapshot([])).toEqual({ snapshot: null, rest: [] });
  });
});

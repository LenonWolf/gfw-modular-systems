import { describe, expect, it } from "vitest";
import { unionRejectionMessage, unionShapes } from "@/lib/mapas/union";
import type { Shape } from "@/lib/mapas/types";

const mapRect = { x: 0, y: 0, width: 900, height: 600 };

const shape = (
  id: number,
  points: number[],
  overrides: Partial<Shape> = {}
): Shape => ({ id, kind: "polygon", points, ...overrides });

const square = (x: number, y: number, size: number) => [
  x,
  y,
  x + size,
  y,
  x + size,
  y + size,
  x,
  y + size,
];

describe("unionShapes", () => {
  it("une figuras solapadas en un único polígono y conserva el área base", () => {
    const result = unionShapes(
      [
        shape(1, square(0, 0, 100), {
          areaId: "area-1",
          name: "Recepción",
          fill: "#A4F4CF",
        }),
        shape(2, square(50, 50, 100)),
      ],
      mapRect
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.shape.kind).toBe("polygon");
    expect(result.shape.areaId).toBe("area-1");
    expect(result.shape.name).toBe("Recepción");
    expect(result.shape.fill).toBe("#A4F4CF");
    expect(result.shape.doors).toEqual([]);
    expect(result.shape.points.length / 2).toBeGreaterThanOrEqual(6);
    expect(result.removedIds).toEqual([1, 2]);
  });

  it("simplifica dos figuras contiguas en un rectángulo", () => {
    const result = unionShapes(
      [shape(1, square(0, 0, 100)), shape(2, square(100, 0, 100))],
      mapRect
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.shape.points.length / 2).toBe(4);
  });

  it("rechaza menos de dos figuras", () => {
    const result = unionShapes([shape(1, square(0, 0, 100))], mapRect);
    expect(result).toEqual({ ok: false, reason: "not-enough-shapes" });
    expect(unionRejectionMessage("not-enough-shapes")).toContain("dos figuras");
  });

  it("rechaza líneas abiertas", () => {
    const result = unionShapes(
      [shape(1, [0, 0, 100, 100], { kind: "line" }), shape(2, square(0, 0, 100))],
      mapRect
    );
    expect(result).toEqual({ ok: false, reason: "open-shape" });
  });

  it("rechaza figuras con puertas", () => {
    const result = unionShapes(
      [
        shape(1, square(0, 0, 100), {
          doors: [{ id: "door-1", edge: 0, offset: 10, width: 20, swing: 1 }],
        }),
        shape(2, square(50, 50, 100)),
      ],
      mapRect
    );
    expect(result).toEqual({ ok: false, reason: "doors-present" });
  });

  it("permite nombres distintos cuando ninguna figura pertenece a un área", () => {
    const result = unionShapes(
      [
        shape(1, square(0, 0, 100), { name: "Sala A" }),
        shape(2, square(50, 50, 100), { name: "Sala B" }),
      ],
      mapRect
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.shape.name).toBe("Sala A");
    expect(result.shape.areaId).toBeUndefined();
  });

  it("rechaza áreas en conflicto", () => {
    const result = unionShapes(
      [
        shape(1, square(0, 0, 100), { areaId: "area-1" }),
        shape(2, square(50, 50, 100), { areaId: "area-2" }),
      ],
      mapRect
    );
    expect(result).toEqual({ ok: false, reason: "area-conflict" });
  });

  it("rechaza resultados con islas separadas", () => {
    const result = unionShapes(
      [shape(1, square(0, 0, 50)), shape(2, square(100, 100, 50))],
      mapRect
    );
    expect(result).toEqual({ ok: false, reason: "multiple-parts" });
  });

  it("rechaza geometrías fuera del mapa", () => {
    const result = unionShapes(
      [shape(1, square(800, 500, 200)), shape(2, square(850, 550, 100))],
      mapRect
    );
    expect(result).toEqual({ ok: false, reason: "outside-map" });
  });
});

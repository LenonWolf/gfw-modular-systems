import { describe, expect, it } from "vitest";
import { resizeRejectionMessage, resizeShapesToSize } from "@/lib/mapas/resize";
import type { Shape } from "@/lib/mapas/types";

const mapRect = { x: 0, y: 0, width: 900, height: 600 };

const shape = (id: number, points: number[], overrides: Partial<Shape> = {}): Shape => ({
  id,
  kind: "polygon",
  points,
  ...overrides,
});

describe("resizeShapesToSize", () => {
  it("ajusta ancho y alto desde la esquina superior izquierda", () => {
    const result = resizeShapesToSize(
      [shape(1, [10, 20, 110, 20, 110, 100, 10, 100])],
      200,
      160,
      mapRect
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.shapes[0].points).toEqual([
      10, 20, 210, 20, 210, 180, 10, 180,
    ]);
  });

  it("escala varias figuras como conjunto conservando sus posiciones relativas", () => {
    const result = resizeShapesToSize(
      [
        shape(1, [0, 0, 100, 0, 100, 100, 0, 100]),
        shape(2, [100, 0, 200, 0, 200, 100, 100, 100]),
      ],
      400,
      100,
      mapRect
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.shapes[0].points).toEqual([0, 0, 200, 0, 200, 100, 0, 100]);
    expect(result.shapes[1].points).toEqual([200, 0, 400, 0, 400, 100, 200, 100]);
  });

  it("conserva y normaliza las puertas de las figuras cerradas", () => {
    const result = resizeShapesToSize(
      [
        shape(1, [0, 0, 100, 0, 100, 100, 0, 100], {
          doors: [{ id: "door-1", edge: 0, offset: 20, width: 30, swing: 1 }],
        }),
      ],
      200,
      200,
      mapRect
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.shapes[0].doors).toHaveLength(1);
    expect(result.shapes[0].doors?.[0].width).toBe(30);
  });

  it("rechaza una selección vacía", () => {
    const result = resizeShapesToSize([], 100, 100, mapRect);
    expect(result).toEqual({ ok: false, reason: "no-selection" });
    expect(resizeRejectionMessage("no-selection")).toContain("Selecciona");
  });

  it("rechaza tamaños menores al mínimo o no numéricos", () => {
    expect(resizeShapesToSize([shape(1, [0, 0, 100, 100])], 11, 100, mapRect)).toEqual({
      ok: false,
      reason: "invalid-size",
    });
    expect(resizeShapesToSize([shape(1, [0, 0, 100, 100])], Number.NaN, 100, mapRect)).toEqual({
      ok: false,
      reason: "invalid-size",
    });
  });

  it("rechaza ejes sin dimensión", () => {
    const result = resizeShapesToSize(
      [shape(1, [10, 10, 10, 110], { kind: "line" })],
      100,
      100,
      mapRect
    );
    expect(result).toEqual({ ok: false, reason: "degenerate-axis" });
  });

  it("rechaza tamaños que salen del mapa", () => {
    const result = resizeShapesToSize(
      [shape(1, [800, 500, 900, 500, 900, 600, 800, 600])],
      200,
      200,
      mapRect
    );
    expect(result).toEqual({ ok: false, reason: "outside-map" });
  });
});

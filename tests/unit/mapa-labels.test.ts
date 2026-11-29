import { describe, expect, it } from "vitest";
import { getLabelLayout } from "@/lib/mapas/labels";
import { pointInPolygon, rectInsidePolygon, type Rect } from "@/lib/mapas/geometry";

const mapRect: Rect = { x: 0, y: 0, width: 900, height: 600 };

describe("getLabelLayout", () => {
  it("oculta etiquetas sin nombre", () => {
    const layout = getLabelLayout(
      { kind: "square", points: [-50, -50, 50, -50, 50, 50, -50, 50] },
      mapRect
    );
    expect(layout.visible).toBe(false);
    expect(layout.text).toBe("");
    expect(layout.lines).toEqual([]);
  });

  it("ajusta la etiqueta al texto dentro de una figura grande", () => {
    const points = [100, 100, 300, 100, 300, 300, 100, 300];
    const layout = getLabelLayout(
      { kind: "square", name: "Recepción", points },
      mapRect
    );

    expect(layout.visible).toBe(true);
    expect(layout.text).toBe("Recepción");
    expect(layout.lines).toEqual(["Recepción"]);
    expect(layout.width).toBeLessThan(200);
    expect(layout.height).toBeLessThan(200);
    expect(rectInsidePolygon(layout, points)).toBe(true);
  });

  it("oculta el nombre si no cabe completo en una figura pequeña", () => {
    const layout = getLabelLayout(
      {
        kind: "square",
        name: "Bodega principal",
        points: [40, 40, 80, 40, 80, 80, 40, 80],
      },
      mapRect
    );

    expect(layout.visible).toBe(false);
  });

  it("mantiene la etiqueta dentro de un triángulo", () => {
    const points = [40, 40, 260, 40, 150, 220];
    const layout = getLabelLayout(
      { kind: "triangle", name: "Sala", points },
      mapRect
    );

    expect(layout.visible).toBe(true);
    expect(rectInsidePolygon(layout, points)).toBe(true);
  });

  it("desplaza la etiqueta de una línea hacia arriba", () => {
    const layout = getLabelLayout(
      { kind: "line", name: "Pasillo", points: [100, 200, 300, 200] },
      mapRect
    );

    expect(layout.visible).toBe(true);
    expect(layout.maxLines).toBe(1);
    expect(layout.y).toBeLessThan(200);
    expect(layout.text).toBe("Pasillo");
  });

  it("mantiene la etiqueta de una línea dentro del mapa", () => {
    const layout = getLabelLayout(
      { kind: "line", name: "Borde", points: [10, 10, 30, 10] },
      mapRect
    );

    expect(layout.visible).toBe(true);
    expect(layout.x).toBeGreaterThanOrEqual(0);
    expect(layout.y).toBeGreaterThanOrEqual(0);
    expect(layout.x + layout.width).toBeLessThanOrEqual(900);
    expect(layout.y + layout.height).toBeLessThanOrEqual(600);
  });
});

describe("contención en polígonos", () => {
  const square = [0, 0, 100, 0, 100, 100, 0, 100];

  it("detecta puntos dentro y fuera del polígono", () => {
    expect(pointInPolygon({ x: 50, y: 50 }, square)).toBe(true);
    expect(pointInPolygon({ x: 150, y: 50 }, square)).toBe(false);
  });

  it("detecta un rectángulo completamente contenido", () => {
    expect(
      rectInsidePolygon({ x: 20, y: 20, width: 40, height: 40 }, square)
    ).toBe(true);
    expect(
      rectInsidePolygon({ x: 80, y: 20, width: 40, height: 40 }, square)
    ).toBe(false);
  });
});

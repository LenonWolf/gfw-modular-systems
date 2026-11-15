import { describe, expect, it } from "vitest";
import { getLabelLayout } from "@/app/mapa/labels";
import type { Rect } from "@/app/mapa/geometry";

const mapRect: Rect = { x: 0, y: 0, width: 900, height: 600 };

describe("getLabelLayout", () => {
  it("oculta etiquetas sin nombre", () => {
    const layout = getLabelLayout({ kind: "square", points: [-50, -50, 50, -50, 50, 50, -50, 50] }, mapRect);
    expect(layout.visible).toBe(false);
    expect(layout.text).toBe("");
  });

  it("coloca la etiqueta dentro de una figura grande", () => {
    const layout = getLabelLayout(
      { kind: "square", name: "Recepción", points: [100, 100, 300, 100, 300, 300, 100, 300] },
      mapRect
    );
    expect(layout.visible).toBe(true);
    expect(layout.compact).toBe(false);
    expect(layout.text).toBe("Recepción");
    expect(layout.x).toBeGreaterThanOrEqual(100);
    expect(layout.x + layout.width).toBeLessThanOrEqual(300);
  });

  it("usa una insignia compacta en figuras pequeñas", () => {
    const layout = getLabelLayout(
      { kind: "triangle", name: "Bodega", points: [40, 40, 60, 40, 50, 58] },
      mapRect
    );
    expect(layout.visible).toBe(true);
    expect(layout.compact).toBe(true);
    expect(layout.text).toBe("B");
  });

  it("desplaza la etiqueta de una línea hacia arriba", () => {
    const layout = getLabelLayout(
      { kind: "line", name: "Pasillo", points: [100, 200, 300, 200] },
      mapRect
    );
    expect(layout.visible).toBe(true);
    expect(layout.compact).toBe(false);
    expect(layout.y).toBeLessThan(200);
    expect(layout.text).toBe("Pasillo");
  });

  it("mantiene la etiqueta dentro del mapa", () => {
    const layout = getLabelLayout(
      { kind: "line", name: "Borde", points: [10, 10, 30, 10] },
      mapRect
    );
    expect(layout.x).toBeGreaterThanOrEqual(0);
    expect(layout.y).toBeGreaterThanOrEqual(0);
    expect(layout.x + layout.width).toBeLessThanOrEqual(900);
  });
});

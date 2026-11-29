import { describe, expect, it } from "vitest";
import {
  DEFAULT_SHAPE_COLOR,
  getShapeColor,
  withShapeColor,
} from "@/lib/mapas/shape-color";
import type { Shape } from "@/lib/mapas/types";

const shapes: Shape[] = [
  { id: 1, kind: "square", points: [-10, -10, 10, -10, 10, 10, -10, 10], fill: "#315c48" },
  { id: 2, kind: "line", points: [-20, 0, 20, 0] },
  { id: 3, kind: "polygon", points: [0, 0, 10, 0, 5, 10], fill: "#a4f4cf" },
];

describe("color base de figuras", () => {
  it("usa el color forest cuando la figura no tiene color", () => {
    expect(getShapeColor(shapes[1])).toBe(DEFAULT_SHAPE_COLOR);
  });

  it("actualiza solo la selección, incluidas las líneas", () => {
    const next = withShapeColor(shapes, [1, 2], "#ffffff");

    expect(next[0].fill).toBe("#ffffff");
    expect(next[1].fill).toBe("#ffffff");
    expect(next[2].fill).toBe("#a4f4cf");
  });

  it("no muta las figuras originales", () => {
    withShapeColor(shapes, [1, 2], "#ffffff");

    expect(shapes[0].fill).toBe("#315c48");
    expect(shapes[1].fill).toBeUndefined();
  });

  it("devuelve la lista original si no hay selección", () => {
    expect(withShapeColor(shapes, [], "#ffffff")).toBe(shapes);
  });
});

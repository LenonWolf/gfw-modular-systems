import { describe, expect, it } from "vitest";
import {
  GRID_SIZE,
  ROTATE_HANDLE_OFFSET,
  ROTATION_STEP,
  getCentroid,
  getGridLines,
  getMaxRadius,
  getRotationHandlePosition,
  getVisibleBounds,
  rotatePoint,
  rotatePoints,
  snapTranslation,
  snapVertex,
} from "@/app/mapa/geometry";

const square = [-50, -50, 50, -50, 50, 50, -50, 50];

describe("rotatePoints", () => {
  it("rota un cuadrado 90 grados alrededor de su centro", () => {
    const rotated = rotatePoints(square, { x: 0, y: 0 }, Math.PI / 2);

    expect(rotated[0]).toBeCloseTo(50);
    expect(rotated[1]).toBeCloseTo(-50);
    expect(rotated[2]).toBeCloseTo(50);
    expect(rotated[3]).toBeCloseTo(50);
    expect(rotated[4]).toBeCloseTo(-50);
    expect(rotated[5]).toBeCloseTo(50);
    expect(rotated[6]).toBeCloseTo(-50);
    expect(rotated[7]).toBeCloseTo(-50);
  });

  it("mantiene el centro de gravedad al rotar", () => {
    const center = getCentroid(square);
    const rotated = rotatePoints(square, center, 0.7);
    const rotatedCenter = getCentroid(rotated);

    expect(rotatedCenter.x).toBeCloseTo(center.x);
    expect(rotatedCenter.y).toBeCloseTo(center.y);
  });
});

describe("rotatePoint", () => {
  it("rota un punto alrededor de un centro arbitrario", () => {
    const result = rotatePoint({ x: 10, y: 0 }, { x: 0, y: 0 }, Math.PI);

    expect(result.x).toBeCloseTo(-10);
    expect(result.y).toBeCloseTo(0);
  });
});

describe("getRotationHandlePosition", () => {
  it("coloca la manija encima de la figura sin rotacion", () => {
    const handle = getRotationHandlePosition(square, 0);
    const radius = getMaxRadius(square, getCentroid(square));

    expect(handle.x).toBeCloseTo(0);
    expect(handle.y).toBeCloseTo(-(radius + ROTATE_HANDLE_OFFSET));
  });

  it("orbita la manija con la rotacion", () => {
    const handle = getRotationHandlePosition(square, ROTATION_STEP);
    const radius = getMaxRadius(square, getCentroid(square)) + ROTATE_HANDLE_OFFSET;

    expect(Math.hypot(handle.x, handle.y)).toBeCloseTo(radius);
    expect(handle.x).toBeGreaterThan(0);
  });
});

describe("snapTranslation", () => {
  it("ajusta a la rejilla cuando no hay figuras cercanas", () => {
    const result = snapTranslation({
      points: [13, 13],
      dx: 0,
      dy: 0,
      others: [],
      threshold: 10,
    });

    expect(result.dx).toBeCloseTo(GRID_SIZE - 13);
    expect(result.dy).toBeCloseTo(GRID_SIZE - 13);
    expect(result.guides).toEqual([]);
  });

  it("da prioridad al iman entre figuras sobre la rejilla", () => {
    const result = snapTranslation({
      points: [100, 100],
      dx: 0,
      dy: 0,
      others: [[104, 300]],
      threshold: 10,
    });

    expect(result.dx).toBeCloseTo(4);
    expect(result.dy).toBeCloseTo(0);
    expect(result.guides).toContainEqual({ orientation: "v", position: 104 });
  });

  it("no se pega a figuras fuera del umbral", () => {
    const result = snapTranslation({
      points: [100, 100],
      dx: 0,
      dy: 0,
      others: [[130, 300]],
      threshold: 10,
    });

    expect(result.dx).toBeCloseTo(0);
    expect(result.dy).toBeCloseTo(0);
    expect(result.guides).toEqual([]);
  });

  it("respeta el desplazamiento aplicado antes de ajustar", () => {
    const result = snapTranslation({
      points: [0, 0],
      dx: 33,
      dy: 0,
      others: [],
      threshold: 10,
    });

    expect(result.dx).toBeCloseTo(40);
  });

  it("no ajusta nada si el snap esta desactivado", () => {
    const result = snapTranslation({
      points: [13, 13],
      dx: 7,
      dy: 9,
      others: [[14, 14]],
      threshold: 10,
      enabled: false,
    });

    expect(result.dx).toBeCloseTo(7);
    expect(result.dy).toBeCloseTo(9);
    expect(result.guides).toEqual([]);
  });
});

describe("snapVertex", () => {
  it("pega un vertice a otro y devuelve guias en ambos ejes", () => {
    const result = snapVertex({
      point: { x: 103, y: 97 },
      others: [[100, 100]],
      threshold: 10,
    });

    expect(result.x).toBeCloseTo(100);
    expect(result.y).toBeCloseTo(100);
    expect(result.guides).toEqual([
      { orientation: "v", position: 100 },
      { orientation: "h", position: 100 },
    ]);
  });

  it("usa la rejilla si no hay vertices cercanos", () => {
    const result = snapVertex({
      point: { x: 33, y: 7 },
      others: [],
      threshold: 10,
    });

    expect(result.x).toBeCloseTo(40);
    expect(result.y).toBeCloseTo(0);
    expect(result.guides).toEqual([]);
  });
});

describe("getVisibleBounds", () => {
  it("devuelve el area del mapa con la vista inicial", () => {
    const bounds = getVisibleBounds({
      x: 0,
      y: 0,
      scale: 1,
      width: 900,
      height: 600,
    });

    expect(bounds).toEqual({ left: 0, top: 0, right: 900, bottom: 600 });
  });

  it("amplia el area visible al alejar el zoom", () => {
    const bounds = getVisibleBounds({
      x: 0,
      y: 0,
      scale: 0.5,
      width: 900,
      height: 600,
    });

    expect(bounds).toEqual({ left: 0, top: 0, right: 1800, bottom: 1200 });
  });

  it("sigue el paneo del stage", () => {
    const bounds = getVisibleBounds({
      x: -200,
      y: -100,
      scale: 1,
      width: 900,
      height: 600,
    });

    expect(bounds).toEqual({ left: 200, top: 100, right: 1100, bottom: 700 });
  });
});

describe("getGridLines", () => {
  it("cubre el area inicial con lineas cada 20px", () => {
    const lines = getGridLines({
      x: 0,
      y: 0,
      scale: 1,
      width: 900,
      height: 600,
    });

    expect(lines.vertical[0]).toBe(0);
    expect(lines.vertical[lines.vertical.length - 1]).toBe(900);
    expect(lines.horizontal[0]).toBe(0);
    expect(lines.horizontal[lines.horizontal.length - 1]).toBe(600);
    expect(lines.vertical.length).toBe(900 / GRID_SIZE + 1);
    expect(lines.horizontal.length).toBe(600 / GRID_SIZE + 1);
  });

  it("se extiende al alejar el zoom", () => {
    const lines = getGridLines({
      x: 0,
      y: 0,
      scale: 0.5,
      width: 900,
      height: 600,
    });

    expect(lines.vertical[0]).toBe(0);
    expect(lines.vertical[lines.vertical.length - 1]).toBe(1800);
    expect(lines.horizontal[0]).toBe(0);
    expect(lines.horizontal[lines.horizontal.length - 1]).toBe(1200);
  });

  it("se desplaza con el paneo", () => {
    const lines = getGridLines({
      x: -200,
      y: -100,
      scale: 1,
      width: 900,
      height: 600,
    });

    expect(lines.left).toBe(200);
    expect(lines.vertical[0]).toBe(200);
    expect(lines.top).toBe(100);
    expect(lines.horizontal[0]).toBe(100);
  });
});

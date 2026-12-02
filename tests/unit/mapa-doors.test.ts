import { describe, expect, it } from "vitest";
import {
  DOOR_MIN_WIDTH,
  canPlaceDoor,
  createDoor,
  doorArcPath,
  doorsOverlap,
  findDoorTarget,
  getDoorVisual,
  normalizeDoors,
  resolveDoorPlacement,
} from "@/lib/mapas/doors";
import type { Door } from "@/lib/mapas/types";

const square = [-50, -50, 50, -50, 50, 50, -50, 50];

const door = (overrides: Partial<Door> = {}): Door => ({
  id: "puerta-1",
  edge: 0,
  offset: 10,
  width: 20,
  swing: 1,
  ...overrides,
});

describe("geometría de puertas", () => {
  it("coloca la hoja hacia el interior de la figura", () => {
    const visual = getDoorVisual(square, door());
    expect(visual).not.toBeNull();
    expect(visual!.hinge.x).toBeCloseTo(-40);
    expect(visual!.hinge.y).toBeCloseTo(-50);
    expect(visual!.end.x).toBeCloseTo(-20);
    expect(visual!.tip.x).toBeCloseTo(-40);
    expect(visual!.tip.y).toBeCloseTo(-30);
  });

  it("invierte la hoja con swing negativo", () => {
    const visual = getDoorVisual(square, door({ swing: -1 }));
    expect(visual!.tip.y).toBeCloseTo(-70);
  });

  it("genera un arco entre la hoja y el otro extremo", () => {
    const visual = getDoorVisual(square, door())!;
    const path = doorArcPath(visual.hinge, visual.width, visual.tip, visual.end);
    expect(path.startsWith("M ")).toBe(true);
    expect(path).toContain(" A 20 20 ");
  });

  it("detecta solapamientos solo en la misma arista", () => {
    expect(doorsOverlap(door(), door({ id: "puerta-2", offset: 20 }), square)).toBe(true);
    expect(doorsOverlap(door(), door({ id: "puerta-2", offset: 40 }), square)).toBe(false);
    expect(doorsOverlap(door(), door({ id: "puerta-2", edge: 1, offset: 0 }), square)).toBe(false);
  });
});

describe("selección de arista", () => {
  it("ignora clics fuera de la figura", () => {
    expect(findDoorTarget(square, { x: 200, y: 200 })).toBeNull();
  });

  it("elige la arista más cercana y centra la puerta en el clic", () => {
    const target = findDoorTarget(square, { x: 0, y: -40 });
    expect(target).not.toBeNull();
    expect(target!.edge).toBe(0);
    expect(target!.width).toBeGreaterThanOrEqual(DOOR_MIN_WIDTH);
    expect(target!.offset + target!.width / 2).toBeCloseTo(50, 0);
  });

  it("crea una puerta con identificador y sentido interior", () => {
    const target = findDoorTarget(square, { x: 0, y: -40 })!;
    const created = createDoor(square, target);
    expect(created.id).toBeTruthy();
    expect(created.swing).toBe(1);
    expect(created.width).toBe(target.width);
  });
});

describe("normalización de puertas", () => {
  it("descarta puertas inválidas y solapadas", () => {
    const doors = normalizeDoors(
      [
        door(),
        door({ id: "puerta-2", offset: 15 }),
        door({ id: "puerta-3", edge: 20 }),
        door({ id: "puerta-4", edge: 1, offset: 0, width: 1000 }),
      ],
      square,
      "square"
    );
    expect(doors).toHaveLength(2);
    expect(doors[0].id).toBe("puerta-1");
    expect(doors[1].edge).toBe(1);
    expect(doors[1].width).toBeLessThanOrEqual(100);
  });

  it("no admite puertas en líneas", () => {
    expect(normalizeDoors([door()], [-10, 0, 10, 0], "line")).toEqual([]);
  });

  it("clampa anchos por debajo del mínimo y corrige el offset", () => {
    const doors = normalizeDoors([door({ width: 1, offset: 500 })], square, "square");
    expect(doors).toHaveLength(1);
    expect(doors[0].width).toBe(DOOR_MIN_WIDTH);
    expect(doors[0].offset).toBeLessThanOrEqual(100 - DOOR_MIN_WIDTH);
  });
});

describe("colocación flexible de puertas", () => {
  it("acepta clics cerca del borde con tolerancia", () => {
    const outside = { x: 0, y: -55 };
    expect(findDoorTarget(square, outside)).toBeNull();

    const target = findDoorTarget(square, outside, 10);
    expect(target).not.toBeNull();
    expect(target!.edge).toBe(0);
    expect(target!.offset + target!.width / 2).toBeCloseTo(50, 0);
  });

  it("centra la puerta en la proyección del cursor sobre la arista", () => {
    const target = findDoorTarget(square, { x: 25, y: -45 })!;
    expect(target.edge).toBe(0);
    expect(target.offset + target.width / 2).toBeCloseTo(75, 0);
  });

  it("detecta solapes al resolver una colocación", () => {
    const placement = resolveDoorPlacement(
      [{ id: 1, kind: "square", points: square, doors: [door({ offset: 30, width: 40 })] }],
      { x: 0, y: -40 }
    );

    expect(placement.status).toBe("overlap");
    expect(placement.shapeId).toBe(1);
  });

  it("avisa cuando solo hay líneas cerca", () => {
    const placement = resolveDoorPlacement(
      [{ id: 1, kind: "line", points: [-50, -50, 50, -50] }],
      { x: 0, y: -45 },
      10
    );

    expect(placement.status).toBe("closed-only");
    expect(placement.target).toBeNull();
  });

  it("avisa cuando no hay ninguna figura cerrada cerca", () => {
    const placement = resolveDoorPlacement(
      [{ id: 1, kind: "square", points: square }],
      { x: 200, y: 200 },
      10
    );

    expect(placement.status).toBe("outside");
  });

  it("avisa cuando el borde es demasiado corto", () => {
    const target = findDoorTarget([-3, -3, 3, -3, 3, 3, -3, 3], { x: 0, y: -2 })!;
    expect(canPlaceDoor([-3, -3, 3, -3, 3, 3, -3, 3], [], target)).toBe(
      "short-edge"
    );
  });
});

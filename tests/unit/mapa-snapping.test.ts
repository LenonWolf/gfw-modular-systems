import { describe, expect, it } from "vitest";
import {
  GRID_SNAP_FACTOR,
  clearSnapSession,
  createSnapSession,
  snapTranslation,
  snapTranslationWithSession,
  snapVertexWithSession,
} from "@/lib/mapas/snapping";

const options = {
  points: [100],
  dx: 0,
  dy: 0,
  others: [[104, 300]],
  threshold: 10,
};

describe("sesión de imán", () => {
  it("mantiene el bloqueo al salir del umbral inicial y lo libera más lejos", () => {
    const session = createSnapSession();
    const first = snapTranslationWithSession(session, options);
    expect(first.dx).toBeCloseTo(4);
    expect(first.guides).toContainEqual({ orientation: "v", position: 104 });

    const sticky = snapTranslationWithSession(session, { ...options, dx: 12 });
    expect(sticky.dx).toBeCloseTo(4);
    expect(sticky.guides).toContainEqual({ orientation: "v", position: 104 });

    const released = snapTranslationWithSession(session, { ...options, dx: 40 });
    expect(released.dx).toBeCloseTo(40);
    expect(released.guides).toEqual([]);
  });

  it("permite cambiar a una figura más cercana con margen", () => {
    const session = createSnapSession();
    snapTranslationWithSession(session, options);
    const result = snapTranslationWithSession(session, {
      ...options,
      others: [[112, 300]],
      dx: 10,
    });
    expect(result.dx).toBeCloseTo(12);
    expect(result.guides).toContainEqual({ orientation: "v", position: 112 });
  });

  it("usa un umbral de rejilla menor que el imán entre figuras", () => {
    const withGrid = snapTranslation({
      points: [131],
      dx: 0,
      dy: 0,
      others: [],
      threshold: 10,
    });
    expect(withGrid.dx).toBeCloseTo(9);

    const session = createSnapSession();
    expect(session.gridThresholdFactor).toBe(GRID_SNAP_FACTOR);
    const withoutSnap = snapTranslationWithSession(session, {
      points: [131],
      dx: 0,
      dy: 0,
      others: [],
      threshold: 10,
    });
    expect(withoutSnap.dx).toBeCloseTo(0);
  });

  it("limpia la sesión al desactivar el imán", () => {
    const session = createSnapSession();
    snapTranslationWithSession(session, options);
    expect(session.x).not.toBeNull();
    const result = snapTranslationWithSession(session, {
      ...options,
      enabled: false,
      dx: 7,
    });
    expect(result.dx).toBe(7);
    expect(session.x).toBeNull();
    expect(session.y).toBeNull();
  });

  it("alinea vértices con la sesión y devuelve guías", () => {
    const session = createSnapSession();
    const result = snapVertexWithSession(session, {
      points: [103, 97],
      dx: 0,
      dy: 0,
      others: [[100, 100]],
      threshold: 10,
    });
    expect(result.dx).toBeCloseTo(-3);
    expect(result.dy).toBeCloseTo(3);
    expect(result.guides).toEqual([
      { orientation: "v", position: 100 },
      { orientation: "h", position: 100 },
    ]);
    clearSnapSession(session);
    expect(session.x).toBeNull();
  });
});

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AREA_STORAGE_KEY,
  areaRecordSchema,
  createAreaRecord,
  deleteArea,
  getArea,
  getAreaStorageSnapshot,
  listAreas,
  parseAreaStorageSnapshot,
  shapeSnapshot,
  subscribeAreaStorage,
  updateAreaDetails,
  updateAreaName,
  updateAreaShape,
  upsertArea,
} from "@/lib/mapas/area-storage";
import { validateAreaImageFile } from "@/lib/mapas/area-image";

const image = "data:image/png;base64,iVBORw0KGgo=";

function record(name = "Recepción") {
  return createAreaRecord({
    name,
    shape: shapeSnapshot({
      kind: "square",
      points: [0, 0, 100, 0, 100, 100, 0, 100],
      fill: "#3b82f6",
    }),
  });
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("area local storage", () => {
  it("creates, updates and deletes an area without losing its details", () => {
    const area = record();
    expect(upsertArea(area)).toEqual({ ok: true });
    expect(listAreas()).toHaveLength(1);
    expect(getArea(area.id)?.name).toBe("Recepción");

    expect(
      updateAreaDetails(area.id, {
        name: "Sala de reuniones",
        description: "Espacio para juntas.",
        imageDataUrl: image,
      })
    ).toEqual({ ok: true });

    expect(getArea(area.id)).toMatchObject({
      name: "Sala de reuniones",
      description: "Espacio para juntas.",
      imageDataUrl: image,
    });

    expect(
      updateAreaShape(area.id, {
        kind: "polygon",
        points: [0, 0, 40, 0, 20, 40],
      })
    ).toEqual({ ok: true });
    expect(getArea(area.id)?.shape).toMatchObject({
      kind: "polygon",
      points: [0, 0, 40, 0, 20, 40],
    });
    expect(getArea(area.id)?.name).toBe("Sala de reuniones");

    expect(deleteArea(area.id)).toEqual({ ok: true });
    expect(getArea(area.id)).toBeNull();
  });

  it("renames an area without touching its details", () => {
    const area = record();
    upsertArea({ ...area, description: "Detalle", imageDataUrl: image });
    expect(updateAreaName(area.id, "  Cocina  ")).toEqual({ ok: true });
    expect(getArea(area.id)).toMatchObject({
      name: "Cocina",
      description: "Detalle",
      imageDataUrl: image,
    });
    expect(updateAreaName("no-existe", "Cocina").ok).toBe(false);
  });

  it("rejects invalid names, shapes and image formats before writing", () => {
    const valid = record();
    expect(upsertArea({ ...valid, name: "   " }).ok).toBe(false);
    expect(upsertArea({ ...valid, shape: { kind: "square", points: [1] } }).ok).toBe(false);
    expect(upsertArea({ ...valid, imageDataUrl: "data:image/svg+xml;base64,AAAA" }).ok).toBe(false);
    expect(listAreas()).toEqual([]);
  });

  it("ignores corrupt or incompatible records and keeps valid ones", () => {
    const valid = record();
    localStorage.setItem(
      AREA_STORAGE_KEY,
      JSON.stringify([valid, { id: "broken" }, { ...record("Otra"), id: valid.id }])
    );

    expect(listAreas()).toHaveLength(1);
    expect(listAreas()[0].name).toBe("Otra");

    localStorage.setItem(AREA_STORAGE_KEY, "{not-json");
    expect(listAreas()).toEqual([]);
    expect(parseAreaStorageSnapshot(null)).toEqual([]);
    expect(getAreaStorageSnapshot()).toBe("{not-json");
  });

  it("notifies subscribers only while subscribed", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeAreaStorage(listener);
    const area = record();

    upsertArea(area);
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    updateAreaDetails(area.id, {
      name: area.name,
      description: "Cambio",
      imageDataUrl: null,
    });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("reports quota failures without throwing", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
      throw new DOMException("Lleno", "QuotaExceededError");
    });

    const result = upsertArea(record());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("espacio");
  });

  it("validates the schema and single image file rules", () => {
    const area = record();
    expect(areaRecordSchema.safeParse(area).success).toBe(true);
    expect(areaRecordSchema.safeParse({ ...area, id: "" }).success).toBe(false);

    expect(() =>
      validateAreaImageFile({ type: "image/png", size: 1024 })
    ).not.toThrow();
    expect(() =>
      validateAreaImageFile({ type: "image/svg+xml", size: 1024 })
    ).toThrow(/PNG/);
    expect(() =>
      validateAreaImageFile({ type: "image/jpeg", size: 3 * 1024 * 1024 })
    ).toThrow(/2 MiB/);
  });
});

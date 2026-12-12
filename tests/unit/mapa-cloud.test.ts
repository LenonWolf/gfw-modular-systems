// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import { api, deleteMap, hydrate, saveWorkspace, cachedWorkspace, type CloudMap } from "@/lib/mapas/cloud";
import { getArea } from "@/lib/mapas/area-storage";
const map: CloudMap = { idMapa: "baee1f04-46db-4b96-8709-7140acd98a24", nombre: "Prueba", version: 1, ancho: 900, alto: 600, imagenMapa: null, figuras: [
  { idFigura: "cc7c6c7c-22d4-4c5b-9f3f-219e37c15917", tipo: "LINEA", vertices: [{ x: 1, y: 2 }, { x: 3, y: 4 }], color: null, rotacion: 0, area: null },
  { idFigura: "aa7c6c7c-22d4-4c5b-9f3f-219e37c15917", tipo: "TRIANGULO", vertices: [{ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 6 }], color: "#ffffff", rotacion: 15, area: { idArea: "bb7c6c7c-22d4-4c5b-9f3f-219e37c15917", nombre: "Área", descripcion: "Detalles", imagen: "empresa/archivo.webp", createdAt: "2026-11-06", updatedAt: "2026-11-06" } },
] };
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); vi.unstubAllGlobals(); });
it("reconstruye todas las figuras y detalles, incluidas figuras sin área", () => {
  const workspace = hydrate(map, "empresa");
  expect(workspace.shapes).toHaveLength(2);
  expect(workspace.shapes[0].points).toEqual([1, 2, 3, 4]);
  expect(workspace.shapes[0].areaId).toBeUndefined();
  expect(getArea(workspace.shapes[1].areaId!)?.description).toBe("Detalles");
});
it("envía la versión y conserva IDs, orden y referencias de imágenes", async () => {
  const workspace = hydrate(map, "empresa");
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ...map, version: 2 })));
  vi.stubGlobal("fetch", fetchMock);
  await saveWorkspace(workspace);
  const body = JSON.parse(fetchMock.mock.calls[0][1].body);
  expect(body.version).toBe(1);
  expect(body.ancho).toBe(900);
  expect(body.alto).toBe(600);
  expect(body.figuras[0].idFigura).toBe(map.figuras[0].idFigura);
  expect(body.figuras[0].area).toBeNull();
  expect(body.figuras[1].area.imagen).toBe("empresa/archivo.webp");
  expect(cachedWorkspace()?.version).toBe(2);
});
it("conserva dimensiones personalizadas al reconstruir y guardar", async () => {
  const wide: CloudMap = { ...map, ancho: 1280, alto: 720 };
  const workspace = hydrate(wide, "empresa");
  expect(workspace.ancho).toBe(1280);
  expect(workspace.alto).toBe(720);
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ...wide, version: 2 })));
  vi.stubGlobal("fetch", fetchMock);
  await saveWorkspace(workspace);
  const body = JSON.parse(fetchMock.mock.calls[0][1].body);
  expect(body.ancho).toBe(1280);
  expect(body.alto).toBe(720);
  expect(cachedWorkspace()).toMatchObject({ ancho: 1280, alto: 720 });
});
it("reconstruye y guarda las puertas de cada figura", async () => {
  const puerta = { id: "puerta-1", edge: 0, offset: 10, width: 40, swing: -1 as const };
  const withDoors: CloudMap = { ...map, figuras: [{ ...map.figuras[1], tipo: "CUADRADO", vertices: [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 200 }, { x: 0, y: 200 }], puertas: [puerta] }] };
  const workspace = hydrate(withDoors, "empresa");
  expect(workspace.shapes[0].doors).toEqual([puerta]);
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ...withDoors, version: 2 })));
  vi.stubGlobal("fetch", fetchMock);
  await saveWorkspace(workspace);
  const body = JSON.parse(fetchMock.mock.calls[0][1].body);
  expect(body.figuras[0].puertas).toEqual([puerta]);
});
it("conserva el estado HTTP cuando el error no es JSON", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>Bad gateway</html>", { status: 502 })));
  await expect(api("/api/mapas")).rejects.toMatchObject({
    name: "ApiError",
    status: 502,
    message: "No se pudo completar la operación",
  });
});
it("conserva el mensaje y el 401 del servidor", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: "No autenticado" }), { status: 401 })));
  await expect(api("/api/mapas")).rejects.toMatchObject({
    name: "ApiError",
    status: 401,
    message: "No autenticado",
  });
});
it("no reemplaza el borrador con una respuesta de conflicto", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: "El mapa cambió" }), { status: 409 })));
  await expect(saveWorkspace(hydrate(map, "empresa"))).rejects.toThrow("El mapa cambió");
  expect(cachedWorkspace()).toBeNull();
});
it("elimina un mapa con DELETE", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true, idMapa: map.idMapa })));
  vi.stubGlobal("fetch", fetchMock);
  await deleteMap(map.idMapa);
  expect(fetchMock).toHaveBeenCalledWith(`/api/mapas/${map.idMapa}`, { method: "DELETE", cache: "no-store" });
});

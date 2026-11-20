import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ account: vi.fn(), find: vi.fn(), update: vi.fn(), updateMap: vi.fn(), transaction: vi.fn(), bitacora: vi.fn() }));
vi.mock("@/lib/server/session", () => ({ authorizedAccount: mocks.account }));
vi.mock("@/lib/audit", () => ({ registrarBitacora: mocks.bitacora }));
vi.mock("@/lib/prisma", () => ({ default: { area: { findFirst: mocks.find }, $transaction: mocks.transaction } }));
import { obtenerArea, actualizarArea } from "@/lib/server/areas";
import { mapaResponse } from "@/lib/server/mapas";
const mapId = "baee1f04-46db-4b96-8709-7140acd98a24";
const areaId = "aaee1f04-46db-4b96-8709-7140acd98a24";
const company = "bbee1f04-46db-4b96-8709-7140acd98a24";
const record = { idArea: areaId, nombre: "Área J", descripcion: "Descripción completa", imagen: null, figura: { mapa: { idMapa: mapId, version: 2 } } };
function request(data: unknown, origin = "http://localhost:3000") {
  return new Request("http://localhost:3000/api/mapas/test/areas/test", { method: "PATCH", headers: { origin, "Content-Type": "application/json" }, body: JSON.stringify(data) });
}
beforeEach(() => {
  vi.resetAllMocks(); vi.stubEnv("NEXTAUTH_URL", "http://localhost:3000");
  mocks.account.mockResolvedValue({ idAdmin: "admin-sesion", empresa: { idEmp: company } });
  mocks.find.mockResolvedValue(record);
  mocks.updateMap.mockResolvedValue({ count: 1 });
  mocks.update.mockResolvedValue({ ...record, nombre: "Actualizada", figura: { mapa: { idMapa: mapId, version: 3 } } });
  mocks.transaction.mockImplementation((fn) => fn({ area: { findFirst: mocks.find, update: mocks.update }, mapa: { updateMany: mocks.updateMap } }));
});
it("obtiene el área desde la base sin depender del almacenamiento del navegador", async () => {
  expect(await obtenerArea(mapId, areaId)).toEqual({ idArea: areaId, idMapa: mapId, nombre: "Área J", descripcion: "Descripción completa", imagen: null, version: 2 });
  expect(mocks.find.mock.calls[0][0].where).toEqual({ idArea: areaId, figura: { idMapa: mapId, mapa: { idEmp: company } } });
});
it("rechaza sesiones ausentes sin consultar áreas", async () => {
  mocks.account.mockResolvedValue(null);
  const response = await mapaResponse(() => obtenerArea(mapId, areaId));
  expect(response.status).toBe(401); expect(mocks.find).not.toHaveBeenCalled();
});
it("no permite consultar ni editar un área inexistente, de otro mapa o de otra empresa", async () => {
  mocks.find.mockResolvedValue(null);
  await expect(obtenerArea(mapId, areaId)).rejects.toMatchObject({ status: 404 });
  await expect(actualizarArea(request({ nombre: "Nueva", version: 2 }), mapId, areaId)).rejects.toMatchObject({ status: 404 });
  expect(mocks.updateMap).not.toHaveBeenCalled(); expect(mocks.update).not.toHaveBeenCalled();
});
it("actualiza solo la información y aumenta la versión del mapa en la misma transacción", async () => {
  const result = await actualizarArea(request({ nombre: " Actualizada ", descripcion: "Texto", imagen: null, version: 2 }), mapId, areaId);
  expect(mocks.updateMap).toHaveBeenCalledWith({ where: { idMapa: mapId, idEmp: company, version: 2 }, data: { version: { increment: 1 } } });
  expect(mocks.update.mock.calls[0][0].data).toEqual({ nombre: "Actualizada", descripcion: "Texto", imagen: null });
  expect(result.version).toBe(3);
});
it("una versión antigua no sobrescribe la información", async () => {
  mocks.updateMap.mockResolvedValue({ count: 0 });
  await expect(actualizarArea(request({ nombre: "Vieja", version: 1 }), mapId, areaId)).rejects.toMatchObject({ status: 409 });
  expect(mocks.update).not.toHaveBeenCalled();
});
it("rechaza orígenes externos, cambios de geometría y rutas de imágenes ajenas", async () => {
  await expect(actualizarArea(request({ nombre: "Nueva", version: 2 }, "https://ajena.test"), mapId, areaId)).rejects.toMatchObject({ status: 403 });
  expect((await mapaResponse(() => actualizarArea(request({ nombre: "Nueva", version: 2, vertices: [] }), mapId, areaId))).status).toBe(400);
  await expect(actualizarArea(request({ nombre: "Nueva", version: 2, imagen: "otra/archivo.webp" }), mapId, areaId)).rejects.toMatchObject({ status: 400 });
  expect(mocks.update).not.toHaveBeenCalled();
});

it("registra la consulta de un área", async () => {
  await obtenerArea(mapId, areaId);
  expect(mocks.bitacora).toHaveBeenCalledWith(expect.objectContaining({ idEmp: company, idAdmin: "admin-sesion", accion: "AREA_CONSULTADA", entidad: "Area" }));
});

it("registra la edición con el nombre anterior y los campos que cambiaron", async () => {
  await actualizarArea(request({ nombre: "Actualizada", descripcion: "Descripción completa", imagen: null, version: 2 }), mapId, areaId);
  expect(mocks.bitacora).toHaveBeenCalledWith(
    expect.objectContaining({ accion: "AREA_ACTUALIZADA", idAdmin: "admin-sesion", detalle: expect.objectContaining({ nombre: "Actualizada", nombreAnterior: "Área J", cambios: ["nombre"] }) }),
    expect.anything(),
  );
});

it("registra los intentos fallidos sin registrar un cambio", async () => {
  mocks.updateMap.mockResolvedValue({ count: 0 });
  await expect(actualizarArea(request({ nombre: "Vieja", version: 1 }), mapId, areaId)).rejects.toMatchObject({ status: 409 });
  expect(mocks.bitacora).toHaveBeenCalledTimes(1);
  expect(mocks.bitacora).toHaveBeenCalledWith(expect.objectContaining({ accion: "AREA_ACTUALIZACION_FALLIDA", detalle: { idMapa: mapId, idArea: areaId, status: 409 } }));
});
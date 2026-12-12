import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ account: vi.fn(), findFirst: vi.fn(), create: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn(), update: vi.fn(), remove: vi.fn(), transaction: vi.fn(), bitacora: vi.fn(), logoDelete: vi.fn() }));

vi.mock("@/lib/server/session", () => ({ authorizedAccount: mocks.account }));
vi.mock("@/lib/prisma", () => ({ default: { mapa: { findFirst: mocks.findFirst, create: mocks.create }, $transaction: mocks.transaction } }));
vi.mock("@/lib/audit", () => ({ registrarBitacora: mocks.bitacora }));
vi.mock("@/lib/server/logo", () => ({ deleteLogo: mocks.logoDelete }));

import { crearMapa, obtenerMapa, actualizarMapa, eliminarMapa, mapaResponse } from "@/lib/server/mapas";
import { mapaSchema } from "@/lib/validation/mapas";
const id = "baee1f04-46db-4b96-8709-7140acd98a24";
const input = { nombre: "Planta", figuras: [{ tipo: "LINEA", vertices: [{ x: 0, y: 0 }, { x: 10, y: 10 }] }] };
function request(value: unknown, origin = "http://localhost:3000") {
  return new Request("http://localhost:3000/api/mapas", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(value) });
}
function deleteRequest(origin = "http://localhost:3000") {
  return new Request(`http://localhost:3000/api/mapas/${id}`, { method: "DELETE", headers: { origin } });
}

beforeEach(() => {
  vi.resetAllMocks(); process.env.NEXTAUTH_URL = "http://localhost:3000";
  mocks.account.mockResolvedValue({ idAdmin: "admin-sesion", empresa: { idEmp: "empresa-sesion" } });
  mocks.create.mockResolvedValue({ idMapa: id, nombre: "Planta", figuras: [] });
  mocks.update.mockResolvedValue({ idMapa: id, nombre: "Planta", version: 3, figuras: [] });
  mocks.remove.mockResolvedValue({ idMapa: id });
  mocks.logoDelete.mockResolvedValue(undefined);
  mocks.transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn({ mapa: { findFirst: mocks.findFirst, create: mocks.create, updateMany: mocks.updateMany, update: mocks.update, delete: mocks.remove }, figura: { deleteMany: mocks.deleteMany } }));
});

describe("backend de mapas", () => {
  it("rechaza peticiones sin sesión antes de consultar mapas", async () => {
    mocks.account.mockResolvedValue(null);
    const response = await mapaResponse(() => obtenerMapa(id));
    expect(response.status).toBe(401); expect(mocks.findFirst).not.toHaveBeenCalled();
  });
  it("limita la consulta a la empresa de la sesión y devuelve 404", async () => {
    mocks.findFirst.mockResolvedValue(null);
    await expect(obtenerMapa(id)).rejects.toMatchObject({ status: 404 });
    expect(mocks.findFirst.mock.calls[0][0].where).toEqual({ idMapa: id, idEmp: "empresa-sesion" });
  });
  it("crea figuras sin área usando una escritura anidada", async () => {
    await crearMapa(request(input));
    const data = mocks.create.mock.calls[0][0].data;
    expect(data.idEmp).toBe("empresa-sesion");
    expect(data.figuras.create[0]).not.toHaveProperty("area");
    expect(data.figuras.create[0].puertas).toEqual([]);
  });

  it("rechaza origen externo y campos de propiedad enviados por cliente", async () => {
    await expect(crearMapa(request(input, "https://externo.test"))).rejects.toMatchObject({ status: 403 });
    expect(mapaSchema.safeParse({ ...input, idEmp: "otra" }).success).toBe(false);
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.bitacora).toHaveBeenCalledWith(expect.objectContaining({ accion: "MAPA_CREACION_FALLIDA", detalle: expect.objectContaining({ status: 403 }) }));
  });

  it("rechaza una versión antigua sin borrar figuras", async () => {
    mocks.findFirst.mockResolvedValue({ idMapa: id, nombre: "Planta", figuras: [] }); mocks.updateMany.mockResolvedValue({ count: 0 });
    await expect(actualizarMapa(request({ ...input, version: 1 }), id)).rejects.toMatchObject({ status: 409 });
    expect(mocks.deleteMany).not.toHaveBeenCalled();

    expect(mocks.bitacora).toHaveBeenCalledTimes(1);
    expect(mocks.bitacora).toHaveBeenCalledWith(expect.objectContaining({ accion: "MAPA_ACTUALIZACION_FALLIDA", detalle: expect.objectContaining({ status: 409 }) }));

  });

  it("reemplaza el conjunto y aumenta la versión dentro de la transacción", async () => {
    mocks.findFirst.mockResolvedValue({ idMapa: id, nombre: "Planta", figuras: [] }); mocks.updateMany.mockResolvedValue({ count: 1 });
    await actualizarMapa(request({ ...input, version: 2 }), id);
    expect(mocks.updateMany.mock.calls[0][0].where).toEqual({ idMapa: id, idEmp: "empresa-sesion", version: 2 });
    expect(mocks.updateMany.mock.calls[0][0].data.version).toEqual({ increment: 1 });
    expect(mocks.deleteMany).toHaveBeenCalledWith({ where: { idMapa: id } });
    expect(mocks.update).toHaveBeenCalled();
  });

  // NUEVA: al crear un mapa se registra en la bitácora con quién lo hizo
  it("registra la creación en la bitácora dentro de la transacción", async () => {
    await crearMapa(request(input));
    expect(mocks.transaction).toHaveBeenCalled();
    expect(mocks.bitacora).toHaveBeenCalledWith(
      expect.objectContaining({ idEmp: "empresa-sesion", idAdmin: "admin-sesion", accion: "MAPA_CREADO", entidad: "Mapa" }),
      expect.anything(),
    );
  });

  // NUEVA: al editar un mapa se registra en la bitácora
  it("registra la actualización en la bitácora", async () => {
    mocks.findFirst.mockResolvedValue({ idMapa: id, nombre: "Planta", figuras: [] }); mocks.updateMany.mockResolvedValue({ count: 1 });
    await actualizarMapa(request({ ...input, version: 2 }), id);
    expect(mocks.bitacora).toHaveBeenCalledWith(
      expect.objectContaining({ idEmp: "empresa-sesion", idAdmin: "admin-sesion", accion: "MAPA_ACTUALIZADO" }),
      expect.anything(),
    );
  });

  it("valida puertas dentro de las aristas y sin solaparse", () => {
    const cuadrado = { tipo: "CUADRADO", vertices: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }] };
    const puerta = { id: "p1", edge: 0, offset: 10, width: 40, swing: 1 };
    expect(mapaSchema.safeParse({ nombre: "Planta", figuras: [{ ...cuadrado, puertas: [puerta] }] }).success).toBe(true);
    expect(mapaSchema.safeParse({ nombre: "Planta", figuras: [{ ...cuadrado, puertas: [{ ...puerta, edge: 9 }] }] }).success).toBe(false);
    expect(mapaSchema.safeParse({ nombre: "Planta", figuras: [{ ...cuadrado, puertas: [{ ...puerta, offset: 80, width: 40 }] }] }).success).toBe(false);
    expect(mapaSchema.safeParse({ nombre: "Planta", figuras: [{ ...cuadrado, puertas: [puerta, { ...puerta, id: "p2", offset: 30 }] }] }).success).toBe(false);
    expect(mapaSchema.safeParse({ nombre: "Planta", figuras: [{ tipo: "LINEA", vertices: [{ x: 0, y: 0 }, { x: 10, y: 0 }], puertas: [puerta] }] }).success).toBe(false);
  });

  it("valida geometría, límites e imágenes", () => {
    expect(mapaSchema.safeParse(input).success).toBe(true);
    expect(mapaSchema.safeParse({ ...input, ancho: 240, alto: 4096 }).success).toBe(true);
    expect(mapaSchema.safeParse({ ...input, ancho: 0 }).success).toBe(false);
    expect(mapaSchema.safeParse({ ...input, ancho: 239 }).success).toBe(false);
    expect(mapaSchema.safeParse({ ...input, alto: 4097 }).success).toBe(false);
    expect(mapaSchema.safeParse({ ...input, imagenMapa: "data:image/png;base64,xxx" }).success).toBe(false);
    expect(mapaSchema.safeParse({ ...input, figuras: [{ ...input.figuras[0], tipo: "POLIGONO" }] }).success).toBe(false);
  });

  it("registra la consulta de un mapa", async () => {
    mocks.findFirst.mockResolvedValue({ idMapa: id, nombre: "Planta", figuras: [] });
    await obtenerMapa(id);
    expect(mocks.bitacora).toHaveBeenCalledWith(expect.objectContaining({ accion: "MAPA_CONSULTADO", idAdmin: "admin-sesion" }));
  });

  it("registra el intento de abrir un mapa ajeno o inexistente", async () => {
    mocks.findFirst.mockResolvedValue(null);
    await expect(obtenerMapa(id)).rejects.toMatchObject({ status: 404 });
    expect(mocks.bitacora).toHaveBeenCalledWith(expect.objectContaining({ accion: "MAPA_CONSULTA_FALLIDA", detalle: { idMapa: id, status: 404 } }));
  });
  
  it("detalla qué áreas se agregaron y quitaron al editar", async () => {
    mocks.findFirst.mockResolvedValue({ idMapa: id, nombre: "Planta vieja", figuras: [{ area: { nombre: "Recepción" } }] });
    mocks.updateMany.mockResolvedValue({ count: 1 });
    mocks.update.mockResolvedValue({ idMapa: id, nombre: "Planta", version: 3, figuras: [{ area: { nombre: "Caja" } }] });
    await actualizarMapa(request({ ...input, version: 2 }), id);
    expect(mocks.bitacora.mock.calls[0][0].detalle).toMatchObject({ nombreAnterior: "Planta vieja", areasAgregadas: ["Caja"], areasEliminadas: ["Recepción"] });
  });

  it("elimina el mapa de la empresa y limpia las imágenes en storage", async () => {
    mocks.findFirst.mockResolvedValue({
      idMapa: id,
      nombre: "Planta",
      imagenMapa: "empresa-sesion/fondo.webp",
      figuras: [{ area: { nombre: "Recepción", imagen: "empresa-sesion/area.webp" } }, { area: null }],
    });
    await eliminarMapa(deleteRequest(), id);
    expect(mocks.findFirst.mock.calls[0][0].where).toEqual({ idMapa: id, idEmp: "empresa-sesion" });
    expect(mocks.remove).toHaveBeenCalledWith({ where: { idMapa: id } });
    expect(mocks.logoDelete).toHaveBeenCalledWith("empresa-sesion/fondo.webp");
    expect(mocks.logoDelete).toHaveBeenCalledWith("empresa-sesion/area.webp");
    expect(mocks.bitacora).toHaveBeenCalledWith(
      expect.objectContaining({ accion: "MAPA_ELIMINADO", entidad: "Mapa", detalle: expect.objectContaining({ idMapa: id, nombre: "Planta" }) }),
      expect.anything(),
    );
  });

  it("no elimina mapas de otra empresa y lo audita como fallo", async () => {
    mocks.findFirst.mockResolvedValue(null);
    await expect(eliminarMapa(deleteRequest(), id)).rejects.toMatchObject({ status: 404 });
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.logoDelete).not.toHaveBeenCalled();
    expect(mocks.bitacora).toHaveBeenCalledWith(expect.objectContaining({ accion: "MAPA_ELIMINACION_FALLIDA", detalle: expect.objectContaining({ status: 404 }) }));
  });

  it("rechaza el borrado desde un origen externo", async () => {
    await expect(eliminarMapa(deleteRequest("https://externo.test"), id)).rejects.toMatchObject({ status: 403 });
    expect(mocks.findFirst).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.bitacora).toHaveBeenCalledWith(expect.objectContaining({ accion: "MAPA_ELIMINACION_FALLIDA", detalle: expect.objectContaining({ status: 403 }) }));
  });

  it("no bloquea el borrado si falla la limpieza de imágenes", async () => {
    mocks.findFirst.mockResolvedValue({ idMapa: id, nombre: "Planta", imagenMapa: "empresa-sesion/fondo.webp", figuras: [] });
    mocks.logoDelete.mockRejectedValue(new Error("storage caído"));
    await expect(eliminarMapa(deleteRequest(), id)).resolves.toEqual({ ok: true, idMapa: id });
    expect(mocks.remove).toHaveBeenCalled();
  });
});
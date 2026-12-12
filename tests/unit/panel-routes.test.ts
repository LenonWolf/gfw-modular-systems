import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";
import { codificarCursor } from "@/lib/validation/panel";

const mocks = vi.hoisted(() => ({ account: vi.fn(), pagina: vi.fn(), mapas: vi.fn() }));
vi.mock("@/lib/server/session", () => ({ authorizedAccount: mocks.account }));
vi.mock("@/lib/server/panel-bitacora", () => ({ paginaBitacora: mocks.pagina }));
vi.mock("@/lib/server/panel-mapas", () => ({ mapasDelPanel: mocks.mapas }));

import { GET as getBitacora } from "@/app/api/panel/bitacora/route";
import { GET as getRecursos } from "@/app/api/panel/recursos/route";

const cuenta = { idAdmin: "admin-1", rolAdmin: "OPERADOR", empresa: { idEmp: "empresa-sesion" } };
const pedir = (ruta: string) => new Request(`http://localhost${ruta}`);

function esPrivada(res: Response) {
  expect(res.headers.get("Cache-Control")).toContain("no-store");
  expect(res.headers.get("Cache-Control")).toContain("private");
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.account.mockResolvedValue(cuenta);
});

describe("GET /api/panel/bitacora", () => {
  it("devuelve la página de la empresa de la sesión, aunque la URL intente otra", async () => {
    const pagina = { items: [{ id: "e1", actor: "Regina", action: "Acceso", entity: "Sesión", timestamp: "2026-12-01T10:00:00.000Z" }], nextCursor: null };
    mocks.pagina.mockResolvedValue(pagina);
    const cursor = codificarCursor({ fecha: new Date("2026-12-01T10:00:00Z"), id: "00000000-0000-4000-8000-000000000001" });
    const res = await getBitacora(pedir(`/api/panel/bitacora?accion=Acceso&limite=5&cursor=${cursor}&idEmp=otra-empresa`));
    expect(res.status).toBe(200);
    esPrivada(res);
    expect(await res.json()).toEqual(pagina);
    expect(mocks.pagina).toHaveBeenCalledWith("empresa-sesion", {
      accion: "Acceso", limite: 5, cursor: { fecha: new Date("2026-12-01T10:00:00Z"), id: "00000000-0000-4000-8000-000000000001" },
    });
  });

  it("usa los valores por defecto sin parámetros", async () => {
    mocks.pagina.mockResolvedValue({ items: [], nextCursor: null });
    const res = await getBitacora(pedir("/api/panel/bitacora"));
    expect(res.status).toBe(200);
    expect(mocks.pagina).toHaveBeenCalledWith("empresa-sesion", { accion: "Todas", limite: 20, cursor: undefined });
  });

  it.each([
    ["cursor=%%%", "La página solicitada no es válida."],
    ["limite=500", undefined],
    ["accion=Borrar", "Acción no válida."],
  ])("responde 400 con un mensaje no técnico para %s", async (query, mensaje) => {
    const res = await getBitacora(pedir(`/api/panel/bitacora?${query}`));
    expect(res.status).toBe(400);
    esPrivada(res);
    const cuerpo = await res.json();
    if (mensaje) expect(cuerpo.error).toBe(mensaje);
    expect(cuerpo.error).not.toMatch(/zod|invalid_|Expected|stack/i);
    expect(mocks.pagina).not.toHaveBeenCalled();
  });

  it("responde 401 sin sesión y no consulta la base", async () => {
    mocks.account.mockResolvedValue(null);
    const res = await getBitacora(pedir("/api/panel/bitacora"));
    expect(res.status).toBe(401);
    esPrivada(res);
    expect(mocks.pagina).not.toHaveBeenCalled();
  });

  it("responde 403 si la cuenta no tiene empresa activa", async () => {
    mocks.account.mockRejectedValue(new AppError(403, "Acceso denegado"));
    const res = await getBitacora(pedir("/api/panel/bitacora"));
    expect(res.status).toBe(403);
  });
});

describe("GET /api/panel/recursos", () => {
  it("devuelve los mapas y áreas de la empresa de la sesión", async () => {
    const recursos = { maps: [{ id: "m1", name: "Planta baja" }], areas: [] };
    mocks.mapas.mockResolvedValue(recursos);
    const res = await getRecursos(pedir("/api/panel/recursos?idEmp=otra-empresa"));
    expect(res.status).toBe(200);
    esPrivada(res);
    expect(await res.json()).toEqual(recursos);
    expect(mocks.mapas).toHaveBeenCalledTimes(1);
    expect(mocks.mapas).toHaveBeenCalledWith("empresa-sesion");
  });

  it("responde 401 sin sesión", async () => {
    mocks.account.mockResolvedValue(null);
    const res = await getRecursos(pedir("/api/panel/recursos"));
    expect(res.status).toBe(401);
    esPrivada(res);
    expect(mocks.mapas).not.toHaveBeenCalled();
  });
});

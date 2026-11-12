import { beforeEach, describe, expect, it, vi } from "vitest";
import type { JWT } from "next-auth/jwt";
import type { Session } from "next-auth";

const mocks = vi.hoisted(() => ({ find: vi.fn(), session: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ default: { administrador: { findUnique: mocks.find, update: vi.fn() } } }));
vi.mock("next-auth", () => ({ getServerSession: mocks.session }));
vi.mock("@/lib/password", () => ({ verifyPassword: vi.fn(), verifyPasswordDummy: vi.fn() }));
vi.mock("@/lib/audit", () => ({ registrarBitacora: vi.fn() }));

import { authOptions } from "@/lib/auth";
import { obtenerSesionValida } from "@/lib/server/session";

const MARCA = new Date("2026-11-01T10:00:00.000Z");
const jwt = (token: Partial<JWT>, user?: unknown) =>
  authOptions.callbacks!.jwt!({ token: token as JWT, user } as never) as Promise<JWT>;
const sesion = (token: Partial<JWT>) =>
  authOptions.callbacks!.session!({
    session: { user: {} } as Session,
    token: token as JWT,
  } as never) as Promise<Session>;
const emitido = (extra: Partial<JWT> = {}): Partial<JWT> => ({
  idAdmin: "admin-a",
  rol: "ADMIN_EMPRESA",
  idEmp: "emp-a",
  credV: MARCA.getTime(),
  invalido: false,
  ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.find.mockResolvedValue({ credencialesActualizadasEn: MARCA });
});

describe("callback jwt", () => {
  it("guarda la marca de credenciales al iniciar sesion", async () => {
    const token = await jwt({}, { id: "admin-a", rol: "ADMIN_EMPRESA", idEmp: "emp-a", credV: MARCA.getTime() });
    expect(token).toMatchObject({ idAdmin: "admin-a", credV: MARCA.getTime(), invalido: false });
    expect(mocks.find).not.toHaveBeenCalled();
  });

  it("acepta una sesion cuya marca coincide con la de la cuenta", async () => {
    expect((await jwt(emitido())).invalido).toBe(false);
    expect(mocks.find).toHaveBeenCalledWith({
      where: { idAdmin: "admin-a" },
      select: { credencialesActualizadasEn: true },
    });
  });

  it("invalida la sesion cuando las credenciales cambiaron despues de emitirla", async () => {
    mocks.find.mockResolvedValue({ credencialesActualizadasEn: new Date(MARCA.getTime() + 60_000) });
    expect((await jwt(emitido())).invalido).toBe(true);
  });

  it("invalida las sesiones emitidas sin marca (anteriores a esta version)", async () => {
    expect((await jwt(emitido({ credV: undefined }))).invalido).toBe(true);
    expect(mocks.find).not.toHaveBeenCalled();
  });

  it("invalida si la cuenta ya no existe", async () => {
    mocks.find.mockResolvedValue(null);
    expect((await jwt(emitido())).invalido).toBe(true);
  });

  it("falla cerrado ante un error de base de datos", async () => {
    mocks.find.mockRejectedValue(new Error("db caida"));
    expect((await jwt(emitido())).invalido).toBe(true);
  });

  it("no vuelve a validar una sesion ya invalida", async () => {
    expect((await jwt(emitido({ invalido: true }))).invalido).toBe(true);
    expect(mocks.find).not.toHaveBeenCalled();
  });
});

describe("callback session y obtenerSesionValida", () => {
  it("expone el estado de invalidez al servidor", async () => {
    expect((await sesion(emitido({ invalido: true }))).invalido).toBe(true);
    expect((await sesion(emitido())).invalido).toBe(false);
  });

  it("devuelve la sesion solo cuando es valida", async () => {
    mocks.session.mockResolvedValue({ user: { idAdmin: "admin-a" }, invalido: false });
    expect(await obtenerSesionValida()).toMatchObject({ user: { idAdmin: "admin-a" } });
  });

  it("trata una sesion invalidada como inexistente", async () => {
    mocks.session.mockResolvedValue({ user: { idAdmin: "admin-a" }, invalido: true });
    expect(await obtenerSesionValida()).toBeNull();
  });

  it("devuelve null sin sesion o sin identificador", async () => {
    mocks.session.mockResolvedValue(null);
    expect(await obtenerSesionValida()).toBeNull();
    mocks.session.mockResolvedValue({ user: {} });
    expect(await obtenerSesionValida()).toBeNull();
  });
});

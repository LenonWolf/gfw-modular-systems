import { beforeEach, describe, expect, it, vi } from "vitest";
import type { JWT } from "next-auth/jwt";
import type { Session } from "next-auth";

const mocks = vi.hoisted(() => ({ find: vi.fn(), session: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ default: { administrador: { findUnique: mocks.find, update: vi.fn() } } }));
vi.mock("next-auth", () => ({ getServerSession: mocks.session }));
vi.mock("@/lib/password", () => ({ verifyPassword: vi.fn(), verifyPasswordDummy: vi.fn() }));
vi.mock("@/lib/audit", () => ({ registrarBitacora: vi.fn() }));

import { authOptions, DURACION_SESION_SEGUNDOS } from "@/lib/auth";
import { authorizedAccount, obtenerSesionValida } from "@/lib/server/session";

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
  expiraEn: Date.now() + DURACION_SESION_SEGUNDOS * 1000,
  revalidableHasta: Date.now() + 2 * 60 * 60 * 1000,
  invalido: false,
  authError: false,
  ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.find.mockResolvedValue({ credencialesActualizadasEn: MARCA });
});

describe("callback jwt", () => {
  it("guarda la marca de credenciales al iniciar sesion", async () => {
    const ahora = Date.now();
    const token = await jwt({}, { id: "admin-a", rol: "ADMIN_EMPRESA", idEmp: "emp-a", credV: MARCA.getTime() });
    expect(token).toMatchObject({ idAdmin: "admin-a", credV: MARCA.getTime(), invalido: false, authError: false });
    expect(token.expiraEn).toBeGreaterThanOrEqual(
      ahora + DURACION_SESION_SEGUNDOS * 1000,
    );
    expect(token.revalidableHasta).toBeGreaterThanOrEqual(ahora + 2 * 60 * 60 * 1000);
    expect(mocks.find).not.toHaveBeenCalled();
  });

  it("acepta una sesion cuya marca coincide con la de la cuenta", async () => {
    const token = await jwt(emitido());
    expect(token.invalido).toBe(false);
    expect(token.authError).toBe(false);
    expect(mocks.find).toHaveBeenCalledWith({
      where: { idAdmin: "admin-a" },
      select: { credencialesActualizadasEn: true },
    });
  });

  it("invalida una sesion vencida sin consultar la base", async () => {
    const token = await jwt(emitido({ expiraEn: Date.now() - 1 }));
    expect(token.invalido).toBe(true);
    expect(token.authError).toBe(false);
    expect(mocks.find).not.toHaveBeenCalled();
  });

  it("invalida la sesion cuando las credenciales cambiaron despues de emitirla", async () => {
    mocks.find.mockResolvedValue({ credencialesActualizadasEn: new Date(MARCA.getTime() + 60_000) });
    const token = await jwt(emitido());
    expect(token.invalido).toBe(true);
    expect(token.authError).toBe(false);
  });

  it("invalida las sesiones emitidas sin marca (anteriores a esta version)", async () => {
    const token = await jwt(emitido({ credV: undefined }));
    expect(token.invalido).toBe(true);
    expect(token.authError).toBe(false);
    expect(mocks.find).not.toHaveBeenCalled();
  });

  it("invalida si la cuenta ya no existe", async () => {
    mocks.find.mockResolvedValue(null);
    const token = await jwt(emitido());
    expect(token.invalido).toBe(true);
    expect(token.authError).toBe(false);
  });

  it("no persiste la invalidez ante un error de base de datos", async () => {
    mocks.find.mockRejectedValue(new Error("db caida"));
    const token = await jwt(emitido());
    expect(token.invalido).toBe(false);
    expect(token.authError).toBe(true);
  });

  it("mantiene invalida la sesion si la base falla y ya estaba invalida", async () => {
    mocks.find.mockRejectedValue(new Error("db caida"));
    const token = await jwt(emitido({ invalido: true }));
    expect(token.invalido).toBe(true);
    expect(token.authError).toBe(true);
  });

  it("recupera una sesion invalida si la marca vuelve a coincidir", async () => {
    const token = await jwt(emitido({ invalido: true }));
    expect(token.invalido).toBe(false);
    expect(token.authError).toBe(false);
  });
});

describe("callback session y obtenerSesionValida", () => {
  it("expone el estado de invalidez al servidor", async () => {
    const token = emitido();
    expect((await sesion({ ...token, invalido: true })).invalido).toBe(true);
    const session = await sesion(token);
    expect(session.invalido).toBe(false);
    expect(session.expiraEn).toBe(token.expiraEn);
    expect(session.revalidableHasta).toBe(token.revalidableHasta);
  });

  it("expone el error temporal sin marcar la sesion como invalida", async () => {
    const session = await sesion(emitido({ authError: true }));
    expect(session.authError).toBe(true);
    expect(session.invalido).toBe(false);
  });

  it("devuelve la sesion solo cuando es valida", async () => {
    mocks.session.mockResolvedValue({ user: { idAdmin: "admin-a" }, invalido: false, authError: false });
    expect(await obtenerSesionValida()).toMatchObject({ user: { idAdmin: "admin-a" } });
  });

  it("trata una sesion invalidada como inexistente", async () => {
    mocks.session.mockResolvedValue({ user: { idAdmin: "admin-a" }, invalido: true, authError: false });
    expect(await obtenerSesionValida()).toBeNull();
  });

  it("rechaza una sesion con error temporal de verificacion", async () => {
    mocks.session.mockResolvedValue({ user: { idAdmin: "admin-a" }, invalido: false, authError: true });
    expect(await obtenerSesionValida()).toBeNull();
  });

  it("devuelve null sin sesion o sin identificador", async () => {
    mocks.session.mockResolvedValue(null);
    expect(await obtenerSesionValida()).toBeNull();
    mocks.session.mockResolvedValue({ user: {} });
    expect(await obtenerSesionValida()).toBeNull();
  });

  it("authorizedAccount responde 503 ante un error temporal de sesion", async () => {
    mocks.session.mockResolvedValue({ user: { idAdmin: "admin-a" }, invalido: false, authError: true });
    await expect(authorizedAccount()).rejects.toMatchObject({ status: 503, message: "Servicio no disponible" });
    expect(mocks.find).not.toHaveBeenCalled();
  });
});

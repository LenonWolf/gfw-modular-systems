import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  solicitar: vi.fn(),
  verificar: vi.fn(),
  restablecer: vi.fn(),
  limite: vi.fn(),
  jar: new Map<string, string>(),
  deleted: [] as string[],
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (mocks.jar.has(name) ? { name, value: mocks.jar.get(name)! } : undefined),
    set: (name: string, value: string) => void mocks.jar.set(name, value),
    delete: (name: string) => {
      mocks.deleted.push(name);
      mocks.jar.delete(name);
    },
  }),
}));
vi.mock("@/lib/server/recovery", () => ({
  solicitarRecuperacion: mocks.solicitar,
  verificarCodigo: mocks.verificar,
  restablecerContrasenia: mocks.restablecer,
}));
vi.mock("@/lib/server/rate-limit", () => ({ dentroDelLimite: mocks.limite, ipDe: () => "203.0.113.7" }));

import { POST as solicitar } from "@/app/api/auth/recuperacion/solicitar/route";
import { POST as verificar } from "@/app/api/auth/recuperacion/verificar/route";
import { POST as restablecer } from "@/app/api/auth/recuperacion/restablecer/route";
import { firmar, leerFirmado } from "@/lib/server/recovery-crypto";
import { MENSAJE_SOLICITUD_NEUTRAL } from "@/lib/contracts/password-recovery";

const ORIGEN = "http://localhost:3000";
const req = (accion: string, cuerpo: unknown, opciones: { origin?: string | null; type?: string; raw?: string } = {}) => {
  const headers: Record<string, string> = { "Content-Type": opciones.type ?? "application/json" };
  const origin = opciones.origin === undefined ? ORIGEN : opciones.origin;
  if (origin) headers.origin = origin;
  return new Request(`${ORIGEN}/api/auth/recuperacion/${accion}`, {
    method: "POST",
    headers,
    body: opciones.raw ?? JSON.stringify(cuerpo),
  });
};
const cookieDeFlujo = (f = "flujo-previo", c = "admin@empresa.mx") =>
  firmar({ f, c, m: "a***@empresa.mx" }, 60_000);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.jar.clear();
  mocks.deleted.length = 0;
  mocks.limite.mockResolvedValue(true);
  mocks.solicitar.mockResolvedValue({ idFlujo: "flujo-nuevo" });
  mocks.verificar.mockResolvedValue({ ok: false, agotado: false });
  mocks.restablecer.mockResolvedValue({ ok: true });
});

describe("origen y formato", () => {
  const casos: [string, typeof solicitar, unknown][] = [
    ["solicitar", solicitar, { correoAdmin: "a@b.mx" }],
    ["verificar", verificar, { codigo: "123456" }],
    ["restablecer", restablecer, { contrasenia: "x", confirmarContrasenia: "x" }],
  ];

  it.each(casos)("%s rechaza peticiones de otro sitio o sin Origin", async (accion, handler, cuerpo) => {
    for (const origin of ["https://atacante.example", null]) {
      const respuesta = await handler(req(accion, cuerpo, { origin }));
      expect(respuesta.status).toBe(403);
    }
    expect(mocks.solicitar).not.toHaveBeenCalled();
    expect(mocks.verificar).not.toHaveBeenCalled();
    expect(mocks.restablecer).not.toHaveBeenCalled();
    expect(mocks.limite).not.toHaveBeenCalled();
  });

  it.each(casos)("%s rechaza contenido que no es JSON", async (accion, handler, cuerpo) => {
    expect((await handler(req(accion, cuerpo, { type: "text/plain" }))).status).toBe(415);
  });

  it.each(casos)("%s responde sin cache ni referer, incluso en errores", async (accion, handler, cuerpo) => {
    for (const respuesta of [
      await handler(req(accion, cuerpo, { origin: "https://atacante.example" })),
      await handler(req(accion, cuerpo)),
    ]) {
      expect(respuesta.headers.get("Cache-Control")).toBe("no-store");
      expect(respuesta.headers.get("Referrer-Policy")).toBe("no-referrer");
    }
  });

  it("rechaza cuerpos demasiado grandes y JSON invalido", async () => {
    expect((await solicitar(req("solicitar", null, { raw: "x".repeat(5000) }))).status).toBe(413);
    expect((await solicitar(req("solicitar", null, { raw: "{no es json" }))).status).toBe(400);
  });
});

describe("solicitar", () => {
  it("responde con el mensaje neutral y fija la cookie del flujo", async () => {
    const respuesta = await solicitar(req("solicitar", { correoAdmin: "Admin@Empresa.mx" }));
    expect(respuesta.status).toBe(202);
    expect(await respuesta.json()).toEqual({ ok: true, mensaje: MENSAJE_SOLICITUD_NEUTRAL });
    expect(mocks.solicitar).toHaveBeenCalledWith({
      correo: "admin@empresa.mx",
      permitidoPorIp: true,
      idFlujoPrevio: undefined,
    });
    const cookie = leerFirmado<{ f: string; c: string; m: string }>(mocks.jar.get("gfw_rec"));
    expect(cookie).toMatchObject({ f: "flujo-nuevo", c: "admin@empresa.mx", m: "a***@empresa.mx" });
  });

  it("da exactamente la misma respuesta para cuentas existentes, inexistentes y limitadas", async () => {
    const cuerpos: string[] = [];
    for (const permitido of [true, false]) {
      mocks.limite.mockResolvedValue(permitido);
      const respuesta = await solicitar(req("solicitar", { correoAdmin: "alguien@empresa.mx" }));
      cuerpos.push(`${respuesta.status} ${await respuesta.text()}`);
    }
    expect(new Set(cuerpos).size).toBe(1);
    expect(mocks.solicitar.mock.calls.map(([datos]) => datos.permitidoPorIp)).toEqual([true, false]);
  });

  it("reenvia usando el correo de la cookie cuando no viene en el cuerpo", async () => {
    mocks.jar.set("gfw_rec", cookieDeFlujo());
    expect((await solicitar(req("solicitar", {}))).status).toBe(202);
    expect(mocks.solicitar).toHaveBeenCalledWith({
      correo: "admin@empresa.mx",
      permitidoPorIp: true,
      idFlujoPrevio: "flujo-previo",
    });
  });

  it("exige un correo cuando no hay flujo previo", async () => {
    expect((await solicitar(req("solicitar", {}))).status).toBe(400);
    expect(mocks.solicitar).not.toHaveBeenCalled();
  });

  it("rechaza campos extra y correos invalidos antes de procesar", async () => {
    expect((await solicitar(req("solicitar", { correoAdmin: "a@b.mx", rolAdmin: "SUPERADMIN" }))).status).toBe(400);
    expect((await solicitar(req("solicitar", { correoAdmin: "no-es-correo" }))).status).toBe(400);
    expect(mocks.solicitar).not.toHaveBeenCalled();
  });

  it("ignora una cookie de flujo alterada", async () => {
    mocks.jar.set("gfw_rec", `${cookieDeFlujo().split(".")[0]}.${"0".repeat(64)}`);
    expect((await solicitar(req("solicitar", {}))).status).toBe(400);
  });
});

describe("verificar", () => {
  it("responde 429 sin evaluar el codigo cuando la IP supero el limite", async () => {
    mocks.limite.mockResolvedValue(false);
    mocks.jar.set("gfw_rec", cookieDeFlujo());
    const respuesta = await verificar(req("verificar", { codigo: "123456" }));
    expect(respuesta.status).toBe(429);
    expect(mocks.verificar).not.toHaveBeenCalled();
  });

  it("cuenta el intento por IP antes de validar el formato", async () => {
    await verificar(req("verificar", { codigo: "abc" }));
    expect(mocks.limite).toHaveBeenCalledWith("verificar", "203.0.113.7", 20);
  });

  it("pide reiniciar cuando no hay flujo", async () => {
    const respuesta = await verificar(req("verificar", { codigo: "123456" }));
    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toMatchObject({ reiniciar: true });
  });

  it("solo acepta 6 digitos", async () => {
    mocks.jar.set("gfw_rec", cookieDeFlujo());
    for (const codigo of ["12345", "1234567", "12345a", "", 123456]) {
      expect((await verificar(req("verificar", { codigo }))).status).toBe(400);
    }
    expect(mocks.verificar).not.toHaveBeenCalled();
  });

  it("no distingue si el codigo era incorrecto o vencido", async () => {
    mocks.jar.set("gfw_rec", cookieDeFlujo());
    const respuesta = await verificar(req("verificar", { codigo: "123456" }));
    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toEqual({ error: "Código incorrecto o vencido", agotado: false });
  });

  it("avisa cuando se agotaron los intentos", async () => {
    mocks.jar.set("gfw_rec", cookieDeFlujo());
    mocks.verificar.mockResolvedValue({ ok: false, agotado: true });
    const cuerpo = await (await verificar(req("verificar", { codigo: "123456" }))).json();
    expect(cuerpo).toMatchObject({ agotado: true, error: expect.stringContaining("Solicita un código nuevo") });
  });

  it("con el codigo correcto entrega el token por cookie y cierra el flujo", async () => {
    mocks.jar.set("gfw_rec", cookieDeFlujo());
    mocks.verificar.mockResolvedValue({ ok: true, token: "token-secreto" });
    const respuesta = await verificar(req("verificar", { codigo: "123456" }));
    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ ok: true });
    expect(mocks.verificar).toHaveBeenCalledWith("flujo-previo", "123456");
    expect(mocks.jar.get("gfw_rec_token")).toBe("token-secreto");
    expect(mocks.deleted).toContain("gfw_rec");
  });
});

describe("restablecer", () => {
  const CUERPO = { contrasenia: "Una frase nueva de prueba 1!", confirmarContrasenia: "Una frase nueva de prueba 1!" };

  it("pide reiniciar cuando no hay token", async () => {
    const respuesta = await restablecer(req("restablecer", CUERPO));
    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toMatchObject({ reiniciar: true });
    expect(mocks.restablecer).not.toHaveBeenCalled();
  });

  it("valida la contraseña y su confirmacion antes de usar el token", async () => {
    mocks.jar.set("gfw_rec_token", "token");
    for (const cuerpo of [
      { ...CUERPO, confirmarContrasenia: "otra distinta" },
      { contrasenia: "corta1!", confirmarContrasenia: "corta1!" },
      { ...CUERPO, rolAdmin: "SUPERADMIN" },
    ]) {
      expect((await restablecer(req("restablecer", cuerpo))).status).toBe(400);
    }
    expect(mocks.restablecer).not.toHaveBeenCalled();
  });

  it("restablece, borra el token y no devuelve datos sensibles", async () => {
    mocks.jar.set("gfw_rec_token", "token");
    const respuesta = await restablecer(req("restablecer", CUERPO));
    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ ok: true });
    expect(mocks.restablecer).toHaveBeenCalledWith("token", CUERPO.contrasenia);
    expect(mocks.deleted).toContain("gfw_rec_token");
  });

  it("conserva el token cuando la contraseña es rechazada para poder corregirla", async () => {
    mocks.jar.set("gfw_rec_token", "token");
    mocks.restablecer.mockResolvedValue({ ok: false, motivo: "igual" });
    const respuesta = await restablecer(req("restablecer", CUERPO));
    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toEqual({ error: "Datos inválidos", campos: ["contrasenia"], motivo: "igual" });
    expect(mocks.deleted).not.toContain("gfw_rec_token");
  });

  it("borra el token y pide reiniciar cuando es invalido o vencido", async () => {
    mocks.jar.set("gfw_rec_token", "token");
    mocks.restablecer.mockResolvedValue({ ok: false, motivo: "token" });
    const respuesta = await restablecer(req("restablecer", CUERPO));
    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toMatchObject({ reiniciar: true });
    expect(mocks.deleted).toContain("gfw_rec_token");
  });
});

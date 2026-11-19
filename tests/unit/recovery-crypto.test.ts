import { afterEach, describe, expect, it, vi } from "vitest";
import {
  firmar,
  generarCodigo,
  generarIdFlujo,
  generarToken,
  hashCodigo,
  hashIp,
  hashToken,
  iguales,
  leerFirmado,
} from "@/lib/server/recovery-crypto";

afterEach(() => vi.useRealTimers());

describe("codigos y hashes", () => {
  it("genera siempre 6 digitos", () => {
    for (let i = 0; i < 200; i++) expect(generarCodigo()).toMatch(/^\d{6}$/);
  });

  it("ata el hash del codigo a su flujo y no deja el codigo en claro", () => {
    const hash = hashCodigo("flujo-a", "123456");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain("123456");
    expect(hash).not.toBe(hashCodigo("flujo-b", "123456"));
    expect(hash).toBe(hashCodigo("flujo-a", "123456"));
  });

  it("separa dominios: la misma cadena da hashes distintos segun su uso", () => {
    expect(hashIp("1.2.3.4")).not.toBe(hashCodigo("1.2.3.4", "1.2.3.4"));
  });

  it("genera identificadores y tokens aleatorios y guarda el token solo como SHA-256", () => {
    expect(generarIdFlujo()).not.toBe(generarIdFlujo());
    const token = generarToken();
    expect(token.length).toBeGreaterThanOrEqual(43);
    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(token)).not.toContain(token);
  });

  it("compara cadenas de forma estricta", () => {
    expect(iguales("abc", "abc")).toBe(true);
    expect(iguales("abc", "abd")).toBe(false);
    expect(iguales("abc", "abcd")).toBe(false);
  });
});

describe("cookies firmadas", () => {
  it("devuelve los datos de una cookie valida", () => {
    const valor = firmar({ f: "flujo", c: "a@b.mx" }, 60_000);
    expect(leerFirmado(valor)).toMatchObject({ f: "flujo", c: "a@b.mx" });
  });

  it("rechaza una cookie alterada", () => {
    const [cuerpo, firma] = firmar({ f: "flujo" }, 60_000).split(".");
    const otro = Buffer.from(JSON.stringify({ f: "otro", exp: Date.now() + 60_000 })).toString("base64url");
    expect(leerFirmado(`${otro}.${firma}`)).toBeNull();
    expect(leerFirmado(`${cuerpo}.${"0".repeat(64)}`)).toBeNull();
  });

  it("rechaza cookies vencidas, vacias o mal formadas", () => {
    vi.useFakeTimers();
    const valor = firmar({ f: "flujo" }, 1000);
    vi.advanceTimersByTime(1001);
    expect(leerFirmado(valor)).toBeNull();
    expect(leerFirmado(undefined)).toBeNull();
    expect(leerFirmado("sin-punto")).toBeNull();
    expect(leerFirmado("a.b.c")).toBeNull();
  });
});

describe("secreto", () => {
  it("falla de forma explicita si falta, es corto o es igual al de la sesion", () => {
    const original = process.env.RECUPERACION_HMAC_SECRET;
    try {
      delete process.env.RECUPERACION_HMAC_SECRET;
      expect(() => hashIp("x")).toThrow(/RECUPERACION_HMAC_SECRET/);
      process.env.RECUPERACION_HMAC_SECRET = "corto";
      expect(() => hashIp("x")).toThrow(/RECUPERACION_HMAC_SECRET/);
      process.env.RECUPERACION_HMAC_SECRET = process.env.NEXTAUTH_SECRET;
      expect(() => hashIp("x")).toThrow(/distinto de NEXTAUTH_SECRET/);
    } finally {
      process.env.RECUPERACION_HMAC_SECRET = original;
    }
  });
});

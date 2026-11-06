import "server-only";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

// el secreto se lee al usarse, asi un entorno sin el no rompe el build pero si falla la operacion
function secreto(): string {
  const valor = process.env.RECUPERACION_HMAC_SECRET;
  if (!valor || valor.length < 32) {
    throw new Error("RECUPERACION_HMAC_SECRET no está configurado o es demasiado corto");
  }
  if (valor === process.env.NEXTAUTH_SECRET) {
    throw new Error("RECUPERACION_HMAC_SECRET debe ser distinto de NEXTAUTH_SECRET");
  }
  return valor;
}

// el prefijo de dominio evita que un HMAC de un uso sirva para otro
function hmac(dominio: string, valor: string): string {
  return createHmac("sha256", secreto()).update(`${dominio}:${valor}`).digest("hex");
}

// 6 digitos con generador criptografico, nunca Math.random
export function generarCodigo(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

// el codigo queda atado a su flujo: el mismo numero en otro flujo da otro hash
export function hashCodigo(idFlujo: string, codigo: string): string {
  return hmac(`codigo:${idFlujo}`, codigo);
}

export function hashIp(ip: string): string {
  return hmac("ip", ip);
}

export function generarIdFlujo(): string {
  return randomBytes(18).toString("base64url");
}

export function generarToken(): string {
  return randomBytes(32).toString("base64url");
}

// el token ya es aleatorio de 256 bits, basta SHA-256 para guardarlo
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// comparacion en tiempo constante
export function iguales(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// cookies firmadas: base64url(json).firma. El contenido se puede leer, pero no alterar
export function firmar(datos: Record<string, unknown>, vigenciaMs: number): string {
  const cuerpo = Buffer.from(JSON.stringify({ ...datos, exp: Date.now() + vigenciaMs })).toString("base64url");
  return `${cuerpo}.${hmac("cookie", cuerpo)}`;
}

export function leerFirmado<T extends Record<string, unknown>>(valor: string | undefined): T | null {
  if (!valor) return null;
  const [cuerpo, firma, resto] = valor.split(".");
  if (!cuerpo || !firma || resto !== undefined) return null;
  if (!iguales(firma, hmac("cookie", cuerpo))) return null;
  try {
    const datos = JSON.parse(Buffer.from(cuerpo, "base64url").toString("utf8")) as T & { exp?: number };
    if (typeof datos.exp !== "number" || datos.exp < Date.now()) return null;
    return datos;
  } catch {
    return null;
  }
}

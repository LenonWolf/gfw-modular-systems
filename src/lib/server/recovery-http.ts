import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AppError } from "@/lib/errors";
import { firmar, leerFirmado } from "./recovery-crypto";

export const COOKIE_FLUJO = "gfw_rec";
export const COOKIE_TOKEN = "gfw_rec_token";
const VIGENCIA_FLUJO_MS = 15 * 60_000;
const VIGENCIA_TOKEN_MS = 10 * 60_000;
const MAX_BODY_BYTES = 4 * 1024;

export interface FlujoCookie extends Record<string, unknown> {
  f: string; // identificador del flujo
  c: string; // correo capturado, solo para poder reenviar el codigo
  m: string; // correo enmascarado que se muestra en pantalla
}

// misma regla que el registro: solo se aceptan peticiones que vienen del propio sitio
export function verificarOrigen(req: Request): void {
  let esperado: string;
  try {
    esperado = new URL(process.env.NEXTAUTH_URL ?? "").origin;
  } catch {
    throw new AppError(503, "Servicio no disponible");
  }
  if (req.headers.get("origin") !== esperado) throw new AppError(403, "Solicitud no permitida");
}

// lee un JSON pequeño; cualquier otra cosa se rechaza antes de procesarla
export async function leerJson(req: Request): Promise<unknown> {
  if (!/^application\/json(?:;|$)/i.test(req.headers.get("content-type") ?? "")) {
    throw new AppError(415, "Formato no permitido");
  }
  const texto = await req.text();
  if (new TextEncoder().encode(texto).length > MAX_BODY_BYTES) throw new AppError(413, "Solicitud demasiado grande");
  try {
    return JSON.parse(texto || "{}");
  } catch {
    throw new AppError(400, "Datos inválidos");
  }
}

// respuestas del flujo: sin cache y sin enviar el referer
export function respuestaJson(cuerpo: unknown, status = 200): NextResponse {
  return NextResponse.json(cuerpo, {
    status,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

// envuelve un handler para que TODA respuesta, tambien las de error, salga sin cache ni referer
export function conCabecerasSeguras(handler: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    const respuesta = await handler(req);
    respuesta.headers.set("Cache-Control", "no-store");
    respuesta.headers.set("Referrer-Policy", "no-referrer");
    return respuesta;
  };
}

const base = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
});

export async function fijarCookieFlujo(datos: FlujoCookie): Promise<void> {
  (await cookies()).set(COOKIE_FLUJO, firmar(datos, VIGENCIA_FLUJO_MS), {
    ...base(),
    maxAge: VIGENCIA_FLUJO_MS / 1000,
  });
}

export async function leerCookieFlujo(): Promise<FlujoCookie | null> {
  const datos = leerFirmado<FlujoCookie>((await cookies()).get(COOKIE_FLUJO)?.value);
  if (!datos || typeof datos.f !== "string" || typeof datos.c !== "string" || typeof datos.m !== "string") return null;
  return datos;
}

export async function borrarCookieFlujo(): Promise<void> {
  (await cookies()).delete(COOKIE_FLUJO);
}

export async function fijarCookieToken(token: string): Promise<void> {
  (await cookies()).set(COOKIE_TOKEN, token, { ...base(), maxAge: VIGENCIA_TOKEN_MS / 1000 });
}

export async function leerCookieToken(): Promise<string | null> {
  return (await cookies()).get(COOKIE_TOKEN)?.value ?? null;
}

export async function borrarCookieToken(): Promise<void> {
  (await cookies()).delete(COOKIE_TOKEN);
}

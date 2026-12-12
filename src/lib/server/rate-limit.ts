import "server-only";
import prisma from "@/lib/prisma";
import { hashIp } from "./recovery-crypto";

const HORA_MS = 60 * 60 * 1000;

// en Vercel x-forwarded-for lo pone la plataforma; sin el, todos comparten la clave "desconocida"
export function ipDe(req: Request): string {
  const reenviada = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return reenviada || req.headers.get("x-real-ip") || "desconocida";
}

// cuenta una peticion en la ventana de la hora actual y dice si todavia esta dentro del limite
// la IP solo se guarda como HMAC, nunca en claro
export async function dentroDelLimite(
  accion: "solicitar" | "verificar" | "activar",
  ip: string,
  maximo: number,
): Promise<boolean> {
  const ventana = new Date(Math.floor(Date.now() / HORA_MS) * HORA_MS);
  const clave = `${accion}:${hashIp(ip)}`;
  const fila = await prisma.limiteTasa.upsert({
    where: { clave_ventana: { clave, ventana } },
    create: { clave, ventana, conteo: 1 },
    update: { conteo: { increment: 1 } },
    select: { conteo: true },
  });
  // limpieza ocasional de ventanas viejas, sin esperar a que termine
  if (Math.random() < 0.02) {
    void prisma.limiteTasa
      .deleteMany({ where: { ventana: { lt: new Date(Date.now() - 24 * HORA_MS) } } })
      .catch(() => undefined);
  }
  return fila.conteo <= maximo;
}

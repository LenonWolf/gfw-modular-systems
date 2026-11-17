import "server-only";
import prisma from "@/lib/prisma";
import { authorizedAccount } from "@/lib/server/session";
import { AppError, manejarError } from "@/lib/errors";
import { mapaSchema, actualizarMapaSchema, mapaIdSchema } from "@/lib/validation/mapas";
import type { z } from "zod";

import { registrarBitacora } from "../audit";

const include = { figuras: { orderBy: [{ orden: "asc" as const }, { idFigura: "asc" as const }], include: { area: true } } };
function dataMapa(input: z.infer<typeof mapaSchema>) {
  const { figuras, ...mapa } = input;
  return { ...mapa, figuras: { create: figuras.map(({ area, ...figura }) => ({ ...figura, ...(area ? { area: { create: area } } : {}) })) } };
}
function checkImages(input: z.infer<typeof mapaSchema>, idEmp: string) {
  for (const path of [input.imagenMapa, ...input.figuras.map((figura) => figura.area?.imagen)]) {
    if (path && !new RegExp(`^${idEmp}/[a-f0-9-]+\\.webp$`).test(path)) throw new AppError(400, "Ruta de imagen no permitida");
  }
}
export async function mapaResponse(action: () => Promise<unknown>, status = 200) {
  try { return Response.json(await action(), { status, headers: { "Cache-Control": "private, no-store" } }); }
  catch (error) { const response = manejarError(error); response.headers.set("Cache-Control", "private, no-store"); return response; }
}

async function cuenta() {
  const account = await authorizedAccount();
  if (!account) throw new AppError(401, "No autenticado");
  return { idEmp: account.empresa.idEmp, idAdmin: account.idAdmin };
}

async function body(req: Request) {
  let origin: string;
  try { origin = new URL(process.env.NEXTAUTH_URL ?? "").origin; }
  catch { throw new AppError(503, "Servicio no disponible"); }
  if (req.headers.get("origin") !== origin) throw new AppError(403, "Solicitud no permitida");
  if (!/^application\/json(?:;|$)/i.test(req.headers.get("content-type") ?? "")) throw new AppError(415, "Formato no permitido");
  const reader = req.body?.getReader();
  if (!reader) throw new AppError(400, "Datos inválidos");
  const chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > 2 * 1024 * 1024) { await reader.cancel(); throw new AppError(413, "Solicitud demasiado grande"); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  try { return JSON.parse(Buffer.concat(chunks, size).toString("utf8")) as unknown; }
  catch { throw new AppError(400, "JSON inválido"); }
}
export async function listarMapas(req: Request) {
  const { idEmp } = await cuenta();
  const raw = new URL(req.url).searchParams.get("pagina") ?? "1";
  if (!/^[1-9]\d{0,5}$/.test(raw)) throw new AppError(400, "Página inválida");
  return prisma.mapa.findMany({ where: { idEmp }, select: { idMapa: true, nombre: true, version: true, updatedAt: true, ancho: true, alto: true }, orderBy: [{ updatedAt: "desc" }, { idMapa: "asc" }], skip: (Number(raw) - 1) * 50, take: 50 });
}

export async function crearMapa(req: Request) {
  const { idEmp, idAdmin } = await cuenta();
  const input = mapaSchema.parse(await body(req));
  checkImages(input, idEmp);
  // el mapa y su registro en bitacora se guardan juntos: o se guardan los dos o ninguno
  return prisma.$transaction(async (tx) => {
    const mapa = await tx.mapa.create({ data: { idEmp, ...dataMapa(input) }, include });
    await registrarBitacora({
      idEmp,
      idAdmin,
      accion: "MAPA_CREADO",
      entidad: "Mapa",
      detalle: { idMapa: mapa.idMapa, nombre: mapa.nombre, figuras: mapa.figuras.length },
    }, tx);
    return mapa;
  });
}

export async function obtenerMapa(id: string) {
  const { idEmp } = await cuenta(); mapaIdSchema.parse(id);
  const mapa = await prisma.mapa.findFirst({ where: { idMapa: id, idEmp }, include });
  if (!mapa) throw new AppError(404, "Mapa no encontrado");
  return mapa;
}

export async function actualizarMapa(req: Request, id: string) {
  const { idEmp, idAdmin } = await cuenta(); mapaIdSchema.parse(id);
  const { version, ...input } = actualizarMapaSchema.parse(await body(req));
  checkImages(input, idEmp);
  return prisma.$transaction(async (tx) => {
    const existing = await tx.mapa.findFirst({ where: { idMapa: id, idEmp }, select: { idMapa: true } });
    if (!existing) throw new AppError(404, "Mapa no encontrado");
    const { figuras, ...mapa } = dataMapa(input);
    const result = await tx.mapa.updateMany({ where: { idMapa: id, idEmp, version }, data: { ...mapa, version: { increment: 1 } } });
    if (!result.count) throw new AppError(409, "El mapa cambió; vuelve a cargarlo antes de guardar");
    await tx.figura.deleteMany({ where: { idMapa: id } });
    const actualizado = await tx.mapa.update({ where: { idMapa: id }, data: { figuras }, include });
    await registrarBitacora({
      idEmp,
      idAdmin,
      accion: "MAPA_ACTUALIZADO",
      entidad: "Mapa",
      detalle: { idMapa: id, nombre: actualizado.nombre, version: actualizado.version, figuras: actualizado.figuras.length },
    }, tx);
    return actualizado;
  });
}
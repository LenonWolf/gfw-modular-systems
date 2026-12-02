import "server-only";
import prisma from "@/lib/prisma";
import { authorizedAccount } from "@/lib/server/session";
import { AppError, manejarError } from "@/lib/errors";
import { mapaSchema, actualizarMapaSchema, mapaIdSchema } from "@/lib/validation/mapas";
import type { z } from "zod";
import { ZodError } from "zod";
import { verificarOrigen } from "@/lib/server/recovery-http";
import { deleteLogo } from "@/lib/server/logo";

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


// registra intentos fallidos o rechazados de un admin identificado
// solo guarda el codigo HTTP, nunca el mensaje interno del error
async function registrarRechazo(
  sesion: { idEmp: string; idAdmin: string },
  accion: string,
  error: unknown,
  detalle: Record<string, unknown> = {},
) {
  const status = error instanceof AppError ? error.status : error instanceof ZodError ? 400 : 500;
  try {
    await registrarBitacora({ ...sesion, accion, entidad: "Mapa", detalle: { ...detalle, status } });
  } catch {
    console.error("[BITACORA_ERROR]", { accion });
  }
}

// el id viene de la URL: solo se guarda si tiene forma de UUID
function idSeguro(id: string) {
  return /^[0-9a-f-]{36}$/i.test(id) ? id : "invalido";
}


export async function readMapJson(req: Request) {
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
  const sesion = await cuenta();
  const { idEmp, idAdmin } = sesion;
  try {
    const input = mapaSchema.parse(await readMapJson(req));
    checkImages(input, idEmp);
    return await prisma.$transaction(async (tx) => {
      const mapa = await tx.mapa.create({ data: { idEmp, ...dataMapa(input) }, include });
      await registrarBitacora({
        idEmp,
        idAdmin,
        accion: "MAPA_CREADO",
        entidad: "Mapa",
        detalle: {
          idMapa: mapa.idMapa,
          nombre: mapa.nombre,
          figuras: mapa.figuras.length,
          areas: mapa.figuras.flatMap((f) => (f.area ? [f.area.nombre] : [])),
        },
      }, tx);
      return mapa;
    });
  } catch (error) {
    await registrarRechazo(sesion, "MAPA_CREACION_FALLIDA", error);
    throw error;
  }
}

export async function obtenerMapa(id: string) {
  const sesion = await cuenta();
  const { idEmp, idAdmin } = sesion;
  try {
    mapaIdSchema.parse(id);
    const mapa = await prisma.mapa.findFirst({ where: { idMapa: id, idEmp }, include });
    if (!mapa) throw new AppError(404, "Mapa no encontrado");
    await registrarBitacora({ idEmp, idAdmin, accion: "MAPA_CONSULTADO", entidad: "Mapa", detalle: { idMapa: mapa.idMapa, nombre: mapa.nombre } });
    return mapa;
  } catch (error) {
    // un 404 aqui puede ser alguien intentando abrir el mapa de otra empresa
    await registrarRechazo(sesion, "MAPA_CONSULTA_FALLIDA", error, { idMapa: idSeguro(id) });
    throw error;
  }
}

export async function actualizarMapa(req: Request, id: string) {
  const sesion = await cuenta();
  const { idEmp, idAdmin } = sesion;
  try {
    mapaIdSchema.parse(id);
    const { version, ...input } = actualizarMapaSchema.parse(await readMapJson(req));
    checkImages(input, idEmp);
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.mapa.findFirst({
        where: { idMapa: id, idEmp },
        select: { idMapa: true, nombre: true, figuras: { select: { area: { select: { nombre: true } } } } },
      });
      if (!existing) throw new AppError(404, "Mapa no encontrado");
      const { figuras, ...mapa } = dataMapa(input);
      const result = await tx.mapa.updateMany({ where: { idMapa: id, idEmp, version }, data: { ...mapa, version: { increment: 1 } } });
      if (!result.count) throw new AppError(409, "El mapa cambió; vuelve a cargarlo antes de guardar");
      await tx.figura.deleteMany({ where: { idMapa: id } });
      const actualizado = await tx.mapa.update({ where: { idMapa: id }, data: { figuras }, include });

      const antes = existing.figuras.flatMap((f) => (f.area ? [f.area.nombre] : []));
      const despues = actualizado.figuras.flatMap((f) => (f.area ? [f.area.nombre] : []));
      await registrarBitacora({
        idEmp,
        idAdmin,
        accion: "MAPA_ACTUALIZADO",
        entidad: "Mapa",
        detalle: {
          idMapa: id,
          nombre: actualizado.nombre,
          ...(existing.nombre !== actualizado.nombre ? { nombreAnterior: existing.nombre } : {}),
          version: actualizado.version,
          figurasAntes: existing.figuras.length,
          figurasDespues: actualizado.figuras.length,
          areasAgregadas: despues.filter((n) => !antes.includes(n)),
          areasEliminadas: antes.filter((n) => !despues.includes(n)),
        },
      }, tx);
      return actualizado;
    });
  } catch (error) {
    await registrarRechazo(sesion, "MAPA_ACTUALIZACION_FALLIDA", error, { idMapa: idSeguro(id) });
    throw error;
  }
}

export async function eliminarMapa(req: Request, id: string) {
  const sesion = await cuenta();
  const { idEmp, idAdmin } = sesion;
  let imagePaths: string[] = [];
  try {
    mapaIdSchema.parse(id);
    verificarOrigen(req);
    await prisma.$transaction(async (tx) => {
      const mapa = await tx.mapa.findFirst({
        where: { idMapa: id, idEmp },
        select: {
          idMapa: true,
          nombre: true,
          imagenMapa: true,
          figuras: { select: { area: { select: { nombre: true, imagen: true } } } },
        },
      });
      if (!mapa) throw new AppError(404, "Mapa no encontrado");

      const paths = [
        mapa.imagenMapa,
        ...mapa.figuras.flatMap((figura) => (figura.area?.imagen ? [figura.area.imagen] : [])),
      ].filter((path): path is string => Boolean(path));
      imagePaths = Array.from(new Set(paths));

      await tx.mapa.delete({ where: { idMapa: id } });
      await registrarBitacora({
        idEmp,
        idAdmin,
        accion: "MAPA_ELIMINADO",
        entidad: "Mapa",
        detalle: {
          idMapa: id,
          nombre: mapa.nombre,
          figuras: mapa.figuras.length,
          areas: mapa.figuras.flatMap((figura) => (figura.area ? [figura.area.nombre] : [])),
        },
      }, tx);
    });

    // La fila ya no existe: las imágenes se retiran en best-effort para no bloquear el borrado.
    for (const path of imagePaths) {
      try { await deleteLogo(path); }
      catch { console.error("[MAPA_CLEANUP_PENDING]", { idMapa: id, path }); }
    }

    return { ok: true, idMapa: id };
  } catch (error) {
    await registrarRechazo(sesion, "MAPA_ELIMINACION_FALLIDA", error, { idMapa: idSeguro(id) });
    throw error;
  }
}
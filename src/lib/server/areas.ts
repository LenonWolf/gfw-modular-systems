import "server-only";
import { ZodError } from "zod";
import prisma from "@/lib/prisma";
import { authorizedAccount } from "@/lib/server/session";
import { AppError } from "@/lib/errors";
import { registrarBitacora } from "@/lib/audit";
import { readMapJson } from "./mapas";
import { actualizarAreaSchema, mapaIdSchema } from "@/lib/validation/mapas";
import type { SavedArea } from "@/lib/contracts/areas";

const select = {
  idArea: true, nombre: true, descripcion: true, imagen: true,
  figura: { select: { mapa: { select: { idMapa: true, version: true } } } },
} as const;

type Sesion = { idEmp: string; idAdmin: string };

async function sesionActual(): Promise<Sesion> {
  const account = await authorizedAccount();
  if (!account) throw new AppError(401, "No autenticado");
  return { idEmp: account.empresa.idEmp, idAdmin: account.idAdmin };
}

// el area solo se busca dentro del mapa y la empresa de la sesion
function filtro(sesion: Sesion, idMapa: string, idArea: string) {
  mapaIdSchema.parse(idMapa); mapaIdSchema.parse(idArea);
  return { idArea, figura: { idMapa, mapa: { idEmp: sesion.idEmp } } };
}

// los ids vienen de la URL: solo se guardan si tienen forma de UUID
function idSeguro(id: string) {
  return /^[0-9a-f-]{36}$/i.test(id) ? id : "invalido";
}

// registra intentos fallidos sin romper la respuesta original (solo el codigo HTTP)
async function registrarRechazo(sesion: Sesion, accion: string, error: unknown, idMapa: string, idArea: string) {
  const status = error instanceof AppError ? error.status : error instanceof ZodError ? 400 : 500;
  try {
    await registrarBitacora({ ...sesion, accion, entidad: "Area", detalle: { idMapa: idSeguro(idMapa), idArea: idSeguro(idArea), status } });
  } catch {
    console.error("[BITACORA_ERROR]", { accion });
  }
}

function project(area: { idArea: string; nombre: string; descripcion: string; imagen: string | null; figura: { mapa: { idMapa: string; version: number } } }): SavedArea {
  const { figura, ...details } = area;
  return { ...details, idMapa: figura.mapa.idMapa, version: figura.mapa.version };
}

export async function obtenerArea(idMapa: string, idArea: string): Promise<SavedArea> {
  const sesion = await sesionActual();
  try {
    const where = filtro(sesion, idMapa, idArea);
    const area = await prisma.area.findFirst({ where, select });
    if (!area) throw new AppError(404, "Área no encontrada");
    await registrarBitacora({ ...sesion, accion: "AREA_CONSULTADA", entidad: "Area", detalle: { idMapa, idArea, nombre: area.nombre } });
    return project(area);
  } catch (error) {
    // un 404 aqui puede ser alguien intentando abrir un area de otra empresa
    await registrarRechazo(sesion, "AREA_CONSULTA_FALLIDA", error, idMapa, idArea);
    throw error;
  }
}

export async function actualizarArea(req: Request, idMapa: string, idArea: string): Promise<SavedArea> {
  const sesion = await sesionActual();
  try {
    const where = filtro(sesion, idMapa, idArea);
    const { version, ...data } = actualizarAreaSchema.parse(await readMapJson(req));
    if (data.imagen && !new RegExp(`^${sesion.idEmp}/[a-f0-9-]+\\.webp$`).test(data.imagen)) {
      throw new AppError(400, "Ruta de imagen no permitida");
    }
    return await prisma.$transaction(async (tx) => {
      const area = await tx.area.findFirst({ where, select });
      if (!area) throw new AppError(404, "Área no encontrada");
      // Comparte el bloqueo de versión con el guardado del mapa completo.
      const result = await tx.mapa.updateMany({
        where: { idMapa, idEmp: sesion.idEmp, version },
        data: { version: { increment: 1 } },
      });
      if (!result.count) throw new AppError(409, "El mapa cambió. Recarga el área antes de guardar.");
      const updated = await tx.area.update({ where: { idArea }, data, select });
      // se guarda que campos cambiaron, no su contenido completo
      const cambios = (["nombre", "descripcion", "imagen"] as const).filter((campo) => area[campo] !== updated[campo]);
      await registrarBitacora({
        ...sesion,
        accion: "AREA_ACTUALIZADA",
        entidad: "Area",
        detalle: {
          idMapa,
          idArea,
          nombre: updated.nombre,
          ...(area.nombre !== updated.nombre ? { nombreAnterior: area.nombre } : {}),
          cambios,
        },
      }, tx);
      return project(updated);
    });
  } catch (error) {
    await registrarRechazo(sesion, "AREA_ACTUALIZACION_FALLIDA", error, idMapa, idArea);
    throw error;
  }
}
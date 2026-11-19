import "server-only";
import prisma from "@/lib/prisma";
import { authorizedAccount } from "@/lib/server/session";
import { AppError } from "@/lib/errors";
import { readMapJson } from "./mapas";
import { actualizarAreaSchema, mapaIdSchema } from "@/lib/validation/mapas";
import type { SavedArea } from "@/lib/contracts/areas";

const select = {
  idArea: true, nombre: true, descripcion: true, imagen: true,
  figura: { select: { mapa: { select: { idMapa: true, version: true } } } },
} as const;

async function context(idMapa: string, idArea: string) {
  const account = await authorizedAccount();
  if (!account) throw new AppError(401, "No autenticado");
  mapaIdSchema.parse(idMapa); mapaIdSchema.parse(idArea);
  return { idArea, figura: { idMapa, mapa: { idEmp: account.empresa.idEmp } } };
}

function project(area: { idArea: string; nombre: string; descripcion: string; imagen: string | null; figura: { mapa: { idMapa: string; version: number } } }): SavedArea {
  const { figura, ...details } = area;
  return { ...details, idMapa: figura.mapa.idMapa, version: figura.mapa.version };
}

export async function obtenerArea(idMapa: string, idArea: string): Promise<SavedArea> {
  const where = await context(idMapa, idArea);
  const area = await prisma.area.findFirst({ where, select });
  if (!area) throw new AppError(404, "Área no encontrada");
  return project(area);
}

export async function actualizarArea(req: Request, idMapa: string, idArea: string): Promise<SavedArea> {
  const where = await context(idMapa, idArea);
  const { version, ...data } = actualizarAreaSchema.parse(await readMapJson(req));
  if (data.imagen && !new RegExp(`^${where.figura.mapa.idEmp}/[a-f0-9-]+\\.webp$`).test(data.imagen)) {
    throw new AppError(400, "Ruta de imagen no permitida");
  }
  return prisma.$transaction(async (tx) => {
    const area = await tx.area.findFirst({ where, select });
    if (!area) throw new AppError(404, "Área no encontrada");
    // Comparte el bloqueo de versión con el guardado del mapa completo.
    const result = await tx.mapa.updateMany({
      where: { idMapa, idEmp: where.figura.mapa.idEmp, version },
      data: { version: { increment: 1 } },
    });
    if (!result.count) throw new AppError(409, "El mapa cambió. Recarga el área antes de guardar.");
    const updated = await tx.area.update({ where: { idArea }, data, select });
    return project(updated);
  });
}

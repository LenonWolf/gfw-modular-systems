import "server-only";
import prisma from "@/lib/prisma";
import type { PanelArea, PanelDoor, PanelMap, PanelShape } from "@/components/panel/panel-data";

const kinds: Record<string, PanelShape["kind"]> = {
  LINEA: "line",
  CUADRADO: "square",
  TRIANGULO: "triangle",
  POLIGONO: "polygon",
};

function pointsFrom(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const point = item as { x?: unknown; y?: unknown };
    return typeof point.x === "number" && Number.isFinite(point.x) && typeof point.y === "number" && Number.isFinite(point.y)
      ? [point.x, point.y]
      : [];
  });
}

function doorsFrom(value: unknown): PanelDoor[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const d = item as Record<string, unknown>;
    if (
      typeof d.id !== "string" ||
      typeof d.edge !== "number" ||
      typeof d.offset !== "number" ||
      typeof d.width !== "number" ||
      (d.swing !== 1 && d.swing !== -1)
    ) return [];
    return [{ id: d.id, edge: d.edge, offset: d.offset, width: d.width, swing: d.swing as 1 | -1 }];
  });
}

function boundingBox(points: number[]) {
  const xs = points.filter((_, index) => index % 2 === 0);
  const ys = points.filter((_, index) => index % 2 === 1);
  if (!xs.length || !ys.length) return { x: 0, y: 0, width: 0, height: 0 };
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

export async function mapasDelPanel(idEmp: string): Promise<{ maps: PanelMap[]; areas: PanelArea[] }> {
  const rows = await prisma.mapa.findMany({
    where: { idEmp },
    orderBy: [{ updatedAt: "desc" }, { idMapa: "asc" }],
    select: {
      idMapa: true,
      nombre: true,
      ancho: true,
      alto: true,
      imagenMapa: true,
      figuras: {
        orderBy: [{ orden: "asc" }, { idFigura: "asc" }],
        select: {
          idFigura: true,
          tipo: true,
          color: true,
          vertices: true,
          puertas: true,
          area: { select: { idArea: true, nombre: true, descripcion: true, imagen: true } },
        },
      },
    },
  });
  const maps: PanelMap[] = [];
  const areas: PanelArea[] = [];
  for (const row of rows) {
    const shapes: PanelShape[] = [];
    for (const figure of row.figuras) {
      const kind = kinds[figure.tipo];
      const points = pointsFrom(figure.vertices);
      if (figure.area) {
        areas.push({
          id: figure.area.idArea,
          mapId: row.idMapa,
          name: figure.area.nombre,
          description: figure.area.descripcion,
          imageSrc: figure.area.imagen ? `/api/mapas/imagen?path=${encodeURIComponent(figure.area.imagen)}` : null,
          ...boundingBox(points),
        });
      }
      // Un dibujo inválido no debe ocultar la información de su área.
      if (!kind || !points.length) continue;
      const doors = doorsFrom(figure.puertas);
      shapes.push({ id: figure.idFigura, kind, points, fill: figure.color, areaId: figure.area?.idArea, ...(doors.length ? { doors } : {}) });
    }
    maps.push({
      id: row.idMapa,
      name: row.nombre,
      description: `Mapa guardado · ${row.ancho} × ${row.alto} px`,
      width: row.ancho,
      height: row.alto,
      imageSrc: row.imagenMapa ? `/api/mapas/imagen?path=${encodeURIComponent(row.imagenMapa)}` : null,
      shapes,
    });
  }
  return { maps, areas };
}

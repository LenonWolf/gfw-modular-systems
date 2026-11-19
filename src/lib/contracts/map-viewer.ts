// Datos de presentación: sin sesiones, credenciales ni dependencias de Prisma.
export type MapDoor = {
  id: string; edge: number; offset: number; width: number; swing: 1 | -1;
};
export type MapFigure = {
  id: string;
  kind: "line" | "square" | "triangle" | "polygon";
  points: readonly number[];
  fill: string | null;
  areaId?: string;
  doors?: readonly MapDoor[];
};
export type ReadOnlyMapData = {
  id: string; name: string; width?: number; height?: number;
  imageSrc?: string | null; shapes?: readonly MapFigure[];
};
export type MapAreaInfo = {
  id: string; name: string; description: string; imageSrc?: string | null;
};
export type VisitorMapData = ReadOnlyMapData & {
  description?: string;
  shapes: readonly MapFigure[];
  areas: readonly MapAreaInfo[];
};

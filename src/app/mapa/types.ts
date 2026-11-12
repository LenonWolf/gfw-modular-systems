export type ShapeKind = "line" | "square" | "triangle" | "polygon";

export type Tool = "select" | "line" | "square" | "triangle" | "polygon";

export type Shape = {
  id: number;
  serverId?: string;
  kind: ShapeKind;
  points: number[];
  fill?: string;
  rotation?: number;
  name?: string;
  areaId?: string;
};

export type AreaShapeSnapshot = {
  kind: ShapeKind;
  points: number[];
  fill?: string;
  rotation?: number;
};

export type AreaRecord = {
  id: string;
  name: string;
  description: string;
  imageDataUrl: string | null;
  shape: AreaShapeSnapshot;
  createdAt: string;
  updatedAt: string;
};

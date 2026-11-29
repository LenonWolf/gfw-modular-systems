export type ShapeKind = "line" | "square" | "triangle" | "polygon";

export type Tool =
  | "select"
  | "line"
  | "square"
  | "triangle"
  | "polygon"
  | "door"
  | "add-node";

export type Door = {
  id: string;
  edge: number;
  offset: number;
  width: number;
  swing: 1 | -1;
};

export type Shape = {
  id: number;
  serverId?: string;
  kind: ShapeKind;
  points: number[];
  fill?: string;
  rotation?: number;
  name?: string;
  areaId?: string;
  doors?: Door[];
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

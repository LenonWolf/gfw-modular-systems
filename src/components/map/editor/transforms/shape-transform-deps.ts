import type { Dispatch, RefObject, SetStateAction } from "react";
import type Konva from "konva";
import type { Rect as GeometryRect } from "@/lib/mapas/geometry";
import type { MapHistorySnapshot } from "@/lib/mapas/history";
import type { AreaRecord, Shape } from "@/lib/mapas/types";
import type { MapEditorAction } from "../map-editor-reducer";

// Dependencias compartidas por los hooks de transformación del editor
export type ShapeTransformDeps = {
    stageRef: RefObject<Konva.Stage | null>;
    shapesRef: RefObject<Shape[]>;
    selectedIdsRef: RefObject<number[]>;
    nextIdRef: RefObject<number>;
    mapRect: GeometryRect;
    snapEnabled: boolean;
    selectionRotation: number;
    setShapes: Dispatch<SetStateAction<Shape[]>>;
    dispatch: Dispatch<MapEditorAction>;
    applySelection: (ids: number[]) => void;
    captureSnapshot: (areas?: AreaRecord[]) => MapHistorySnapshot;
    pushUndoSnapshot: (snapshot: MapHistorySnapshot) => void;
    recordUndo: (areas?: AreaRecord[]) => void;
    cacheBeforeArea: (nextShapes: Shape[]) => void;
};

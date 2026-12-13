import type { Dispatch, RefObject, SetStateAction } from "react";
import type Konva from "konva";
import type { Rect as GeometryRect } from "@/lib/mapas/geometry";
import type { Shape, Tool } from "@/lib/mapas/types";
import type { LabelEditorState, MapEditorAction } from "../map-editor-reducer";

// Dependencias compartidas por los hooks de interacción con el lienzo
export type StageInteractionDeps = {
    stageRef: RefObject<Konva.Stage | null>;
    gridLayerRef: RefObject<Konva.Layer | null>;
    shapesRef: RefObject<Shape[]>;
    selectedIdsRef: RefObject<number[]>;
    nextIdRef: RefObject<number>;
    panModeRef: RefObject<boolean>;
    tool: Tool;
    draftPoints: number[];
    fillColor: string;
    snapEnabled: boolean;
    mapRect: GeometryRect;
    labelEditor: LabelEditorState | null;
    setShapes: Dispatch<SetStateAction<Shape[]>>;
    dispatch: Dispatch<MapEditorAction>;
    applySelection: (ids: number[]) => void;
    recordUndo: () => void;
    cacheBeforeArea: (nextShapes: Shape[]) => void;
};

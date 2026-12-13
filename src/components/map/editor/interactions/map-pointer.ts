import {
    SNAP_DISTANCE,
    clampPointToRect,
} from "@/lib/mapas/geometry";
import { snapPoint } from "@/lib/mapas/snapping";
import { DOOR_HIT_TOLERANCE } from "../map-editor-helpers";
import type { StageInteractionDeps } from "./stage-interaction-deps";

// Posición del puntero en coordenadas del mapa (con o sin snapping) y tolerancia de puertas.
// No usa hooks: son funciones que leen los refs en el momento de llamarlas.
export function createMapPointer({ stageRef, shapesRef, snapEnabled, mapRect }: StageInteractionDeps) {
    const getMapPoint = () => {
        const stage = stageRef.current;
        if (!stage) return null;
        const pointer = stage.getRelativePointerPosition();
        if (!pointer) return null;

        const snapped = snapPoint({
        point: { x: pointer.x, y: pointer.y },
        others: shapesRef.current.map((shape) => shape.points),
        threshold: SNAP_DISTANCE / (stage.scaleX() ?? 1),
        enabled: snapEnabled,
        });
        return clampPointToRect({ x: snapped.x, y: snapped.y }, mapRect);
    };

    const getRawMapPoint = () => {
        const stage = stageRef.current;
        if (!stage) return null;
        const pointer = stage.getRelativePointerPosition();
        if (!pointer) return null;
        return clampPointToRect({ x: pointer.x, y: pointer.y }, mapRect);
    };

    const getDoorTolerance = () =>
        DOOR_HIT_TOLERANCE / (stageRef.current?.scaleX() ?? 1);

    return { getMapPoint, getRawMapPoint, getDoorTolerance };
}

export type MapPointer = ReturnType<typeof createMapPointer>;

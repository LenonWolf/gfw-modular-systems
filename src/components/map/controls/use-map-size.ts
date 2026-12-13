"use client";

import type { Dispatch, FormEvent, RefObject } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
    MAP_SIZE_MAX,
    MAP_SIZE_MIN,
    MAP_SIZE_PRESETS,
    findMapSizePreset,
    isValidMapSize,
    type MapSize,
} from "@/lib/mapas/size";
import type { Workspace } from "@/lib/mapas/cloud";
import { pointsWithinRect } from "@/lib/mapas/geometry";
import { failure, success } from "@/lib/client/user-messages";
import type { Shape } from "@/lib/mapas/types";
import { mapCustomSizeSchema } from "@/lib/validation/mapas";
import type { MapControlsAction } from "./map-controls-reducer";
import { sizeValues, type SizeFormInput, type SizeFormOutput } from "./map-size-controls";

// Tamaño del mapa: tamaños predefinidos, tamaño personalizado (React Hook Form + Zod)
// y la comprobación de que ninguna figura quede fuera al reducirlo
export function useMapSize({
    size,
    shapes,
    workspace,
    dispatch,
    onSize,
    dirtyRef,
}: {
    size: MapSize;
    shapes: Shape[];
    workspace: Workspace | null;
    dispatch: Dispatch<MapControlsAction>;
    onSize: (size: MapSize) => void;
    dirtyRef: RefObject<boolean>;
}) {
    const presetId = findMapSizePreset(size.width, size.height)?.id;
    const sizeForm = useForm<SizeFormInput, unknown, SizeFormOutput>({
        resolver: zodResolver(mapCustomSizeSchema),
        defaultValues: sizeValues(size),
        mode: "onSubmit",
    });
    const { reset: resetSize } = sizeForm;

    const changeSize = (next: MapSize) => {
        if (!workspace) return false;
        if (!isValidMapSize(next)) {
        dispatch({
            type: "setMessage",
            message: failure(`El tamaño debe estar entre ${MAP_SIZE_MIN} y ${MAP_SIZE_MAX} px por lado.`),
        });
        return false;
        }
        if (next.width === size.width && next.height === size.height) return true;
        const rect = { x: 0, y: 0, width: next.width, height: next.height };
        if (shapes.some((shape) => !pointsWithinRect(shape.points, rect))) {
        dispatch({
            type: "setMessage",
            message: failure(
            "No se puede reducir el área: hay figuras fuera del nuevo tamaño. Muévelas o elimínalas primero.",
            ),
        });
        return false;
        }
        dirtyRef.current = true;
        dispatch({
        type: "patchWorkspace",
        patch: { ancho: next.width, alto: next.height },
        message: success(`Tamaño del mapa: ${next.width} × ${next.height} px.`),
        });
        onSize(next);
        return true;
    };

    const changePreset = (id: string) => {
        if (id === "custom") {
        dispatch({ type: "setCustomMode", customMode: true });
        resetSize(sizeValues(size));
        return;
        }
        const preset = MAP_SIZE_PRESETS.find((item) => item.id === id);
        if (!preset) return;
        dispatch({ type: "setCustomMode", customMode: false });
        if (changeSize({ width: preset.width, height: preset.height })) {
        resetSize(sizeValues(preset));
        }
    };

    const handleSubmitCustomSize = (event: FormEvent<HTMLFormElement>) =>
        void sizeForm.handleSubmit(({ width, height }) => {
        const next = { width: Number(width), height: Number(height) };
        if (changeSize(next)) resetSize(sizeValues(next));
        })(event);

    return { sizeForm, resetSize, presetId, changePreset, handleSubmitCustomSize };
}

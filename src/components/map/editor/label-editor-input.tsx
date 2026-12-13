"use client";

import { useEffect, useRef, type Dispatch } from "react";
import { AREA_NAME_MAX_LENGTH } from "@/lib/mapas/area-storage";
import type { LabelEditorState, MapEditorAction } from "./map-editor-reducer";
import type { useStageInteractions } from "./use-stage-interactions";

// Campo de texto sobre el lienzo para renombrar un área: Enter guarda, Escape cancela
export function LabelEditorInput({
    labelEditor,
    dispatch,
    interactions,
}: {
    labelEditor: LabelEditorState;
    dispatch: Dispatch<MapEditorAction>;
    interactions: ReturnType<typeof useStageInteractions>;
}) {
    const labelInputRef = useRef<HTMLInputElement>(null);
    const editingLabelShapeId = labelEditor.shapeId;

    useEffect(() => {
        if (editingLabelShapeId !== null) {
        labelInputRef.current?.focus();
        }
    }, [editingLabelShapeId]);

    return (
        <input
        ref={labelInputRef}
        maxLength={AREA_NAME_MAX_LENGTH}
        value={labelEditor.value}
        aria-label="Editar nombre del área"
        onChange={(event) =>
            dispatch({
            type: "updateLabelEditorValue",
            value: event.target.value,
            })
        }
        onFocus={(event) => event.currentTarget.select()}
        onBlur={interactions.commitLabelEditor}
        onKeyDown={(event) => {
            if (event.key === "Enter") {
            event.preventDefault();
            interactions.commitLabelEditor();
            } else if (event.key === "Escape") {
            event.preventDefault();
            interactions.cancelLabelEditor();
            }
        }}
        className="absolute z-20 min-h-11 rounded-md border-2 border-forest bg-mint px-2 text-center text-sm font-semibold text-deep shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-deep"
        style={{
            left: labelEditor.left,
            top: labelEditor.top,
            width: labelEditor.width,
        }}
        />
    );
}

"use client";

import {
    FaArrowPointer,
    FaCircleInfo,
    FaDoorOpen,
    FaDrawPolygon,
    FaList,
    FaMagnet,
    FaObjectGroup,
    FaPen,
    FaPlay,
    FaPlus,
    FaSquare,
    FaTrash,
} from "react-icons/fa6";
import type { Tool } from "@/lib/mapas/types";
import { toolButtonClass } from "./map-editor-helpers";

type MapToolbarProps = {
    tool: Tool;
    selectedCount: number;
    canUnion: boolean;
    areaPanelOpen: boolean;
    snapEnabled: boolean;
    selectedColor: string;
    onActivateTool: (tool: Tool) => void;
    onUnion: () => void;
    onOpenAreaInfo: () => void;
    onOpenAreaPanel: () => void;
    onToggleSnap: () => void;
    onBeginColorEdit: () => void;
    onApplyColor: (color: string) => void;
    onCommitColorEdit: () => void;
    onDeleteSelected: () => void;
};

export function MapToolbar({
    tool,
    selectedCount,
    canUnion,
    areaPanelOpen,
    snapEnabled,
    selectedColor,
    onActivateTool,
    onUnion,
    onOpenAreaInfo,
    onOpenAreaPanel,
    onToggleSnap,
    onBeginColorEdit,
    onApplyColor,
    onCommitColorEdit,
    onDeleteSelected,
}: MapToolbarProps) {
    return (
        /* Excepción nativa: herramientas con solo icono, aria-pressed y tamaño compacto en una barra densa */
        <div className="flex flex-col gap-2">
        <button
            type="button"
            onClick={() => onActivateTool("select")}
            className={toolButtonClass(tool === "select")}
            aria-pressed={tool === "select"}
            title="Select (V) · Seleccionar y mover figuras"
            aria-label="Seleccionar y mover figuras (Select, V)"
            aria-keyshortcuts="V"
        >
            <FaArrowPointer aria-hidden="true" />
        </button>

        <button
            type="button"
            onClick={() => onActivateTool("line")}
            className={toolButtonClass(tool === "line")}
            aria-pressed={tool === "line"}
            title="Pen (P) · Dibujar línea con dos clics"
            aria-label="Dibujar línea con dos clics (Pen, P)"
            aria-keyshortcuts="P"
        >
            <FaPen aria-hidden="true" />
        </button>

        <button
            type="button"
            onClick={() => onActivateTool("square")}
            className={toolButtonClass(tool === "square")}
            aria-pressed={tool === "square"}
            title="Square (R) · Colocar cuadrado"
            aria-label="Colocar cuadrado (Square, R)"
            aria-keyshortcuts="R"
        >
            <FaSquare aria-hidden="true" />
        </button>

        <button
            type="button"
            onClick={() => onActivateTool("triangle")}
            className={toolButtonClass(tool === "triangle")}
            aria-pressed={tool === "triangle"}
            title="Triangle (T) · Colocar triángulo"
            aria-label="Colocar triángulo (Triangle, T)"
            aria-keyshortcuts="T"
        >
            <FaPlay aria-hidden="true" />
        </button>

        <button
            type="button"
            onClick={() => onActivateTool("polygon")}
            className={toolButtonClass(tool === "polygon")}
            aria-pressed={tool === "polygon"}
            title="Polygon (Shift+P) · Dibujar polígono por puntos"
            aria-label="Dibujar polígono por puntos (Polygon, Shift+P)"
            aria-keyshortcuts="Shift+P"
        >
            <FaDrawPolygon aria-hidden="true" />
        </button>

        <button
            type="button"
            onClick={() => onActivateTool("add-node")}
            className={toolButtonClass(tool === "add-node")}
            aria-pressed={tool === "add-node"}
            title="Add node (N) · Clic en una arista para insertar un vértice"
            aria-label="Añadir nodo (Add node, N)"
            aria-keyshortcuts="N"
        >
            <FaPlus aria-hidden="true" />
        </button>

        <button
            type="button"
            onClick={() => onActivateTool("door")}
            className={toolButtonClass(tool === "door")}
            aria-pressed={tool === "door"}
            title="Door (D) · Añadir puertas; Alt+clic sobre una puerta la elimina"
            aria-label="Añadir puertas (Door, D)"
            aria-keyshortcuts="D"
        >
            <FaDoorOpen aria-hidden="true" />
        </button>

        <button
            type="button"
            onClick={onUnion}
            disabled={!canUnion}
            className={`${toolButtonClass(false)} disabled:cursor-not-allowed disabled:opacity-40`}
            title="Union (U) · Unir dos o más figuras cerradas"
            aria-label="Unir figuras (Union, U)"
            aria-keyshortcuts="U"
        >
            <FaObjectGroup aria-hidden="true" />
        </button>

        <button
            type="button"
            onClick={onOpenAreaInfo}
            disabled={selectedCount !== 1}
            className={`${toolButtonClass(false)} disabled:cursor-not-allowed disabled:opacity-40`}
            title="Editar el nombre del área seleccionada"
            aria-label="Información del área seleccionada"
        >
            <FaCircleInfo aria-hidden="true" />
        </button>

        <button
            type="button"
            onClick={onOpenAreaPanel}
            className={toolButtonClass(areaPanelOpen)}
            aria-expanded={areaPanelOpen}
            title="Areas (Ctrl+Shift+A) · Áreas del mapa: descripción e imágenes"
            aria-label="Abrir panel de áreas (Areas, Ctrl+Shift+A)"
            aria-keyshortcuts="Control+Shift+A Meta+Shift+A"
        >
            <FaList aria-hidden="true" />
        </button>

        <button
            type="button"
            onClick={onToggleSnap}
            className={toolButtonClass(snapEnabled)}
            title={
            snapEnabled
                ? "Snap (S) · Desactivar imán y rejilla"
                : "Snap (S) · Activar imán y rejilla"
            }
            aria-label="Imán y rejilla (Snap, S)"
            aria-keyshortcuts="S"
            aria-pressed={snapEnabled}
        >
            <FaMagnet aria-hidden="true" />
        </button>

        <label
            className="flex flex-col items-center gap-1 text-xs"
            title={
            selectedCount > 0
                ? "Cambia el color de la selección; sin selección define el color de las figuras nuevas"
                : "Color de relleno de las figuras nuevas y de trazo de las líneas"
            }
        >
            <span>Color</span>
            <input
            type="color"
            value={selectedColor}
            onFocus={onBeginColorEdit}
            onPointerDown={onBeginColorEdit}
            onChange={(event) => onApplyColor(event.target.value)}
            onBlur={onCommitColorEdit}
            className="h-11 w-16 cursor-pointer rounded border border-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep"
            />
        </label>

        <button
            type="button"
            onClick={onDeleteSelected}
            disabled={selectedCount === 0}
            className="h-16 w-16 rounded flex items-center justify-center text-2xl font-bold border-2 border-forest bg-transparent text-deep transition-colors enabled:hover:bg-deep enabled:hover:text-mint disabled:border-forest/40 disabled:text-deep/60 disabled:cursor-not-allowed motion-reduce:transition-none"
            title="Delete (Delete/Backspace) · Borrar figuras seleccionadas"
            aria-label="Borrar figuras seleccionadas (Delete)"
            aria-keyshortcuts="Delete Backspace"
        >
            <FaTrash aria-hidden="true" />
        </button>
        </div>
    );
}
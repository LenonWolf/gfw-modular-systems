import {
    DOOR_MAX_PER_SHAPE,
    type Door,
    type DoorPlacementStatus,
} from "@/lib/mapas/doors";
import {
    getCentroid,
    getCombinedBounds,
    getRotationHandlePosition,
    type Point,
    type Rect as GeometryRect,
    type ScaleHandle,
} from "@/lib/mapas/geometry";
import { getShapeColor } from "@/lib/mapas/shape-color";
import type { Shape } from "@/lib/mapas/types";
import { failure, type UserMessage } from "@/lib/client/user-messages";
import type { SelectionSizeDraft } from "../selection-size-control";
import type { MapEditorState } from "./map-editor-reducer";

export const GUIDE_EXTENT = 100000;
export const MARQUEE_MIN_SIZE = 3;
export const DOOR_HIT_TOLERANCE = 12;
export const SCALE_HANDLES: ScaleHandle[] = [
    "nw",
    "n",
    "ne",
    "e",
    "se",
    "s",
    "sw",
    "w",
];

export const ATAJOS_TEXT = `
Los atajos de teclado disponibles son:

• Select (V), Pen (P), Square (R), Triangle (T), Polygon (Shift+P), Add node (N), Door (D), Union (U).
• CTRL + S: Save (guardar mapa). CTRL + SHIFT + E: Export PNG. CTRL + SHIFT + A: Areas (panel de áreas).
• CTRL + Z / CTRL + SHIFT + Z: Undo / redo.
• CTRL + C / CTRL + X / CTRL + V: Copy / cut / paste.
• Delete / Backspace: Delete selección. Esc: Cancelar acción.
• S: Snap (imán y rejilla). H (mantener): Pan temporal. Clic derecho + arrastrar: mover el mapa.
• [ / ]: Rotate ±15°. Shift + [+ / -]: Scale selección.
• Shift + arrastrar control: Escala uniforme. Alt + arrastrar control: Escala simétrica.
• Shift + Alt + arrastrar control: Uniforme y simétrica.
• Enter: cerrar el polígono en curso. Clic en una arista con Add node: insertar vértice.
`;

const PRESET_SIZES = {
    square: { halfWidth: 50, halfHeight: 50 },
    triangle: { halfWidth: 60, halfHeight: 55 },
} as const;

export const getPresetCenter = (
    kind: "square" | "triangle",
    x: number,
    y: number,
    rect: GeometryRect,
) => {
    const { halfWidth, halfHeight } = PRESET_SIZES[kind];
    return {
        x: Math.min(rect.x + rect.width - halfWidth, Math.max(rect.x + halfWidth, x)),
        y: Math.min(rect.y + rect.height - halfHeight, Math.max(rect.y + halfHeight, y)),
    };
};

export const buildPresetPoints = (
    kind: "square" | "triangle",
    centerX: number,
    centerY: number,
) => {
    const { halfWidth, halfHeight } = PRESET_SIZES[kind];
    if (kind === "square") {
        return [
        centerX - halfWidth,
        centerY - halfHeight,
        centerX + halfWidth,
        centerY - halfHeight,
        centerX + halfWidth,
        centerY + halfHeight,
        centerX - halfWidth,
        centerY + halfHeight,
        ];
    }
    return [
        centerX,
        centerY - halfHeight,
        centerX + halfWidth,
        centerY + halfHeight,
        centerX - halfWidth,
        centerY + halfHeight,
    ];
};

export const toolButtonClass = (active: boolean) =>
    `h-16 w-16 rounded flex items-center justify-center text-2xl font-bold transition-colors motion-reduce:transition-none ${
        active
        ? "bg-mint text-deep ring-2 ring-forest"
        : "bg-forest text-mint hover:bg-deep"
    }`;

export const DOOR_STATUS_MESSAGES: Record<
    Exclude<DoorPlacementStatus, "valid">,
    UserMessage
> = {
    outside: failure(
        "No hay una figura cerrada en ese punto. Haz clic dentro de una figura o junto a su borde.",
    ),
    "closed-only": failure("Las puertas solo se pueden añadir a figuras cerradas."),
    "short-edge": failure(
        "Ese borde es demasiado corto para una puerta. Prueba en otro tramo.",
    ),
    overlap: failure(
        "Ya hay una puerta en ese tramo. Mueve el cursor unos píxeles a lo largo del borde.",
    ),
    max: failure(`Esta figura ya tiene el máximo de ${DOOR_MAX_PER_SHAPE} puertas.`),
};

export const DOOR_STATUS_HINTS: Record<
    Exclude<DoorPlacementStatus, "valid">,
    string
> = {
    outside: "Fuera de una figura cerrada",
    "closed-only": "Las líneas no admiten puertas",
    "short-edge": "Borde demasiado corto",
    overlap: "Ya hay una puerta aquí",
    max: "Máximo de puertas alcanzado",
};

function projectToSegment(p: Point, a: Point, b: Point) {
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const ab2 = abx * abx + aby * aby;
    if (ab2 < 1e-6) return { point: a, dist: Math.hypot(p.x - a.x, p.y - a.y) };
    let t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / ab2;
    t = Math.max(0.05, Math.min(0.95, t));
    const point = { x: a.x + abx * t, y: a.y + aby * t };
    return { point, dist: Math.hypot(p.x - point.x, p.y - point.y) };
}

export function findNodeInsertion(shapes: Shape[], point: Point, scale: number) {
    const threshold = 12 / scale;
    let best: { shapeId: number; edge: number; point: Point; dist: number } | null =
        null;

    for (const shape of shapes) {
        const pts = shape.points;
        const count = Math.floor(pts.length / 2);
        const segs = shape.kind !== "line" ? count : Math.max(0, count - 1);
        for (let i = 0; i < segs; i++) {
        const j = (i + 1) % count;
        const a = { x: pts[i * 2], y: pts[i * 2 + 1] };
        const b = { x: pts[j * 2], y: pts[j * 2 + 1] };
        const proj = projectToSegment(point, a, b);
        if (proj.dist <= threshold && (!best || proj.dist < best.dist)) {
            best = { shapeId: shape.id, edge: i, point: proj.point, dist: proj.dist };
        }
        }
    }
    return best;
}

export type SelectionMetrics = ReturnType<typeof getSelectionMetrics>;

export function getSelectionMetrics(shapes: Shape[], state: MapEditorState) {
    const selectedId = state.selectedIds.length === 1 ? state.selectedIds[0] : null;
    const selectedShapes = shapes.filter((shape) =>
        state.selectedIds.includes(shape.id),
    );
    const selectedShape = selectedId === null ? null : (selectedShapes[0] ?? null);
    const selectedColor =
        selectedShapes.length > 0 ? getShapeColor(selectedShapes[0]) : state.fillColor;
    const canUnion =
        selectedShapes.length >= 2 &&
        !selectedShapes.some((shape) => shape.kind === "line");

    const previewShape = state.doorPreview
        ? (shapes.find((shape) => shape.id === state.doorPreview?.shapeId) ?? null)
        : null;
    const previewDoor: Door | null = state.doorPreview
        ? { id: "door-preview", ...state.doorPreview.target, swing: 1 }
        : null;

    const selectedPoints = selectedShapes.flatMap((shape) => shape.points);
    const selectionBounds =
        selectedShapes.length > 0
        ? getCombinedBounds(selectedShapes.map((shape) => shape.points))
        : null;
    const groupBounds = selectedShapes.length > 1 ? selectionBounds : null;
    const rotateCenter =
        selectedPoints.length > 0 ? getCentroid(selectedPoints) : null;
    const rotateRotation =
        state.selectedIds.length === 1
        ? (selectedShape?.rotation ?? 0)
        : state.selectionRotation;
    const rotateHandle = rotateCenter
        ? getRotationHandlePosition(selectedPoints, rotateRotation)
        : null;

    const currentWidth =
        selectionBounds === null ? null : selectionBounds.maxX - selectionBounds.minX;
    const currentHeight =
        selectionBounds === null ? null : selectionBounds.maxY - selectionBounds.minY;

    const sizeKey = `${state.selectedIds.join(",")}:${currentWidth ?? ""}:${currentHeight ?? ""}`;
    const effectiveSizeDraft: SelectionSizeDraft =
        state.sizeDraft.key === sizeKey
        ? state.sizeDraft
        : {
            width: currentWidth === null ? "" : String(Math.round(currentWidth)),
            height: currentHeight === null ? "" : String(Math.round(currentHeight)),
            };

    return {
        selectedId,
        selectedShapes,
        selectedColor,
        canUnion,
        previewShape,
        previewDoor,
        selectionBounds,
        groupBounds,
        rotateCenter,
        rotateHandle,
        currentWidth,
        currentHeight,
        sizeKey,
        effectiveSizeDraft,
    };
}
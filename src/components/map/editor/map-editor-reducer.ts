import type { DoorPlacementStatus, DoorTarget } from "@/lib/mapas/doors";
import type { Guide, Point, Rect as GeometryRect } from "@/lib/mapas/geometry";
import { MAP_PALETTE } from "@/lib/mapas/map-visual-style";
import { DEFAULT_MAP_SIZE, type MapSize } from "@/lib/mapas/size";
import type { Tool } from "@/lib/mapas/types";
import type { UserMessage } from "@/lib/client/user-messages";
import type { SelectionSizeDraft } from "../selection-size-control";

export type DoorPreviewState = {
    shapeId: number;
    target: DoorTarget;
    status: DoorPlacementStatus;
};

export type LabelEditorState = {
    shapeId: number;
    left: number;
    top: number;
    width: number;
    value: string;
};

export type MessageChannel = "door" | "union" | "size";

export type MapEditorState = {
    tool: Tool;
    selectedIds: number[];
    selectionRotation: number;
    fillColor: string;
    snapEnabled: boolean;
    panMode: boolean;
    cloudBusy: boolean;
    mapSize: MapSize;
    backgroundSrc: string | null;
    hoveredId: number | null;
    hoveredDoorKey: string | null;
    draftPoints: number[];
    cursorPos: Point | null;
    presetPreview: number[] | null;
    nodePreview: Point | null;
    marquee: GeometryRect | null;
    guides: Guide[];
    doorPreview: DoorPreviewState | null;
    messages: Record<MessageChannel, UserMessage | null>;
    sizeDraft: SelectionSizeDraft & { key: string };
    shortcutsOpen: boolean;
    areaPanelOpen: boolean;
    areaDialogShapeId: number | null;
    labelEditor: LabelEditorState | null;
};

export const INITIAL_MAP_EDITOR_STATE: MapEditorState = {
    tool: "select",
    selectedIds: [],
    selectionRotation: 0,
    fillColor: MAP_PALETTE.forest,
    snapEnabled: true,
    panMode: false,
    cloudBusy: true,
    mapSize: DEFAULT_MAP_SIZE,
    backgroundSrc: null,
    hoveredId: null,
    hoveredDoorKey: null,
    draftPoints: [],
    cursorPos: null,
    presetPreview: null,
    nodePreview: null,
    marquee: null,
    guides: [],
    doorPreview: null,
    messages: { door: null, union: null, size: null },
    sizeDraft: { key: "", width: "", height: "" },
    shortcutsOpen: false,
    areaPanelOpen: false,
    areaDialogShapeId: null,
    labelEditor: null,
};

export type MapEditorAction =
    | { type: "select"; ids: number[] }
    | { type: "setSelectionRotation"; rotation: number }
    | { type: "addSelectionRotation"; delta: number }
    | { type: "changeTool"; tool: Tool; clearDraft?: boolean }
    | { type: "setDraftPoints"; points: number[] }
    | { type: "appendDraftPoint"; x: number; y: number }
    | { type: "setCursorPos"; pos: Point | null }
    | { type: "setPresetPreview"; points: number[] | null }
    | { type: "setNodePreview"; point: Point | null }
    | { type: "setDoorPreview"; preview: DoorPreviewState | null }
    | { type: "setMessage"; channel: MessageChannel; message: UserMessage | null }
    | { type: "setSizeDraft"; draft: SelectionSizeDraft & { key: string } }
    | { type: "toggleSnap" }
    | { type: "setPanMode"; active: boolean }
    | { type: "setCloudBusy"; busy: boolean }
    | { type: "setMapSize"; size: MapSize }
    | { type: "setBackgroundSrc"; src: string | null }
    | { type: "setFillColor"; color: string }
    | { type: "setHoveredId"; id: number | null }
    | { type: "setHoveredDoorKey"; key: string | null }
    | { type: "setGuides"; guides: Guide[] }
    | { type: "setMarquee"; marquee: GeometryRect | null }
    | { type: "toggleShortcuts" }
    | { type: "setAreaPanelOpen"; open: boolean }
    | { type: "setAreaDialogShapeId"; shapeId: number | null }
    | { type: "setLabelEditor"; editor: LabelEditorState | null }
    | { type: "updateLabelEditorValue"; value: string }
    | { type: "escapeInteraction" }
    | { type: "restoreAfterSnapshot"; selection: number[] }
    | { type: "resetForLoadedShapes" };

export function mapEditorReducer(
    state: MapEditorState,
    action: MapEditorAction,
): MapEditorState {
    switch (action.type) {
        case "select":
        return {
            ...state,
            selectedIds: Array.from(new Set(action.ids)),
            selectionRotation: 0,
        };
        case "setSelectionRotation":
        return { ...state, selectionRotation: action.rotation };
        case "addSelectionRotation":
        return { ...state, selectionRotation: state.selectionRotation + action.delta };
        case "changeTool": {
        const leavingDoor = action.tool !== "door";
        return {
            ...state,
            tool: action.tool,
            doorPreview: leavingDoor ? null : state.doorPreview,
            hoveredDoorKey: leavingDoor ? null : state.hoveredDoorKey,
            messages: leavingDoor ? { ...state.messages, door: null } : state.messages,
            draftPoints: action.clearDraft ? [] : state.draftPoints,
            cursorPos: action.clearDraft ? null : state.cursorPos,
            presetPreview: action.clearDraft ? null : state.presetPreview,
        };
        }
        case "setDraftPoints":
        return { ...state, draftPoints: action.points };
        case "appendDraftPoint":
        return { ...state, draftPoints: [...state.draftPoints, action.x, action.y] };
        case "setCursorPos":
        return { ...state, cursorPos: action.pos };
        case "setPresetPreview":
        return { ...state, presetPreview: action.points };
        case "setNodePreview":
        return { ...state, nodePreview: action.point };
        case "setDoorPreview":
        return { ...state, doorPreview: action.preview };
        case "setMessage":
        return {
            ...state,
            messages: { ...state.messages, [action.channel]: action.message },
        };
        case "setSizeDraft":
        return { ...state, sizeDraft: action.draft };
        case "toggleSnap":
        return { ...state, snapEnabled: !state.snapEnabled };
        case "setPanMode":
        return state.panMode === action.active
            ? state
            : { ...state, panMode: action.active };
        case "setCloudBusy":
        return state.cloudBusy === action.busy
            ? state
            : { ...state, cloudBusy: action.busy };
        case "setMapSize":
        return { ...state, mapSize: action.size };
        case "setBackgroundSrc":
        return { ...state, backgroundSrc: action.src };
        case "setFillColor":
        return { ...state, fillColor: action.color };
        case "setHoveredId":
        return state.hoveredId === action.id ? state : { ...state, hoveredId: action.id };
        case "setHoveredDoorKey":
        return state.hoveredDoorKey === action.key
            ? state
            : { ...state, hoveredDoorKey: action.key };
        case "setGuides":
        return { ...state, guides: action.guides };
        case "setMarquee":
        return { ...state, marquee: action.marquee };
        case "toggleShortcuts":
        return { ...state, shortcutsOpen: !state.shortcutsOpen };
        case "setAreaPanelOpen":
        return { ...state, areaPanelOpen: action.open };
        case "setAreaDialogShapeId":
        return { ...state, areaDialogShapeId: action.shapeId };
        case "setLabelEditor":
        return { ...state, labelEditor: action.editor };
        case "updateLabelEditorValue":
        return state.labelEditor
            ? { ...state, labelEditor: { ...state.labelEditor, value: action.value } }
            : state;
        case "escapeInteraction":
        return {
            ...state,
            tool: "select",
            marquee: null,
            draftPoints: [],
            cursorPos: null,
            presetPreview: null,
            doorPreview: null,
            hoveredDoorKey: null,
            messages: { ...state.messages, door: null },
        };
        case "restoreAfterSnapshot":
        return {
            ...state,
            tool: "select",
            selectedIds: Array.from(new Set(action.selection)),
            selectionRotation: 0,
            draftPoints: [],
            guides: [],
            presetPreview: null,
            labelEditor: null,
            areaDialogShapeId: null,
            doorPreview: null,
            hoveredDoorKey: null,
            messages: { ...state.messages, door: null },
        };
        case "resetForLoadedShapes":
        return {
            ...state,
            selectedIds: [],
            selectionRotation: 0,
            draftPoints: [],
        };
    }
}
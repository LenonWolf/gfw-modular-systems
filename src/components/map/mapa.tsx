"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { Button, Input } from "@lenonwolf/scre-design-system";
import { conservarFocoAlPulsar } from "@/components/ui/submit-button";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { DEFAULT_MAP_SIZE, type MapSize } from "@/lib/mapas/size";
import { mapAreaNameFormSchema } from "@/lib/validation/mapas";
import {
  Stage,
  Layer,
  Group,
  Rect,
  Line,
  Path,
  Circle,
  Text,
  Shape as KonvaShape,
  Image as KonvaImage,
} from "react-konva";
import Konva from "konva";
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
  FaSheetPlastic,
} from "react-icons/fa6";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ROTATE_HANDLE_OFFSET,
  ROTATION_STEP,
  SNAP_DISTANCE,
  clampPointToRect,
  clampTranslationToBounds,
  getBounds,
  getCentroid,
  getCombinedBounds,
  getGridLines,
  getMaxRadius,
  getRotationHandlePosition,
  getScaleHandlePoint,
  pointsWithinRect,
  rectIntersectsBounds,
  rotatePoints,
  scalePointsFromAnchor,
  type Guide,
  type Point,
  type Rect as GeometryRect,
  type ScaleHandle,
} from "@/lib/mapas/geometry";
import {
  clearSnapSession,
  createSnapSession,
  snapPoint,
  snapTranslationWithSession,
  snapVertexWithSession,
} from "@/lib/mapas/snapping";
import {
  AREA_NAME_MAX_LENGTH,
  createAreaRecord,
  deleteArea,
  getArea,
  shapeSnapshot,
  subscribeAreaStorage,
  updateAreaName,
  updateAreaShape,
  upsertArea,
} from "@/lib/mapas/area-storage";
import {
  DOOR_MAX_PER_SHAPE,
  doorArcPath,
  createDoor,
  getDoorVisual,
  normalizeDoors,
  resolveDoorPlacement,
  type Door,
  type DoorPlacementStatus,
  type DoorTarget,
} from "@/lib/mapas/doors";
import { getLabelLayout } from "@/lib/mapas/labels";
import {
  getCompassLabelPosition,
  getCompassNorthPoints,
  getCompassSouthLine,
  getCompassTicks,
} from "@/lib/mapas/compass";
import { unionRejectionMessage, unionShapes } from "@/lib/mapas/union";
import { resizeRejectionMessage, resizeShapesToSize } from "@/lib/mapas/resize";
import {
  SelectionSizeControl,
  type SelectionSizeDraft,
} from "./selection-size-control";
import { getShapeColor, withShapeColor } from "@/lib/mapas/shape-color";
import {
  COMPASS_STYLE,
  DOOR_STYLE,
  LABEL_STYLE,
  MAP_PALETTE,
} from "@/lib/mapas/map-visual-style";
import {
  createHistorySnapshot,
  popHistorySnapshot,
  pushHistorySnapshot,
  type MapHistorySnapshot,
} from "@/lib/mapas/history";
import type { AreaRecord, Shape, Tool } from "@/lib/mapas/types";
import MapControls from "./map-controls";
import AreaPanel from "./area-panel";
import { cachedWorkspace, cacheWorkspace } from "@/lib/mapas/cloud";
import { StatusMessage } from "@/components/ui/status-message";
import { failure, success, type UserMessage } from "@/lib/client/user-messages";

const GUIDE_EXTENT = 100000;
const MARQUEE_MIN_SIZE = 3;
const SCALE_HANDLES: ScaleHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

const Atajos = `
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

const getPresetCenter = (
  kind: "square" | "triangle",
  x: number,
  y: number,
  rect: GeometryRect
) => {
  const { halfWidth, halfHeight } = PRESET_SIZES[kind];
  return {
    x: Math.min(
      rect.x + rect.width - halfWidth,
      Math.max(rect.x + halfWidth, x)
    ),
    y: Math.min(
      rect.y + rect.height - halfHeight,
      Math.max(rect.y + halfHeight, y)
    ),
  };
};

const buildPresetPoints = (
  kind: "square" | "triangle",
  centerX: number,
  centerY: number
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
 
const toolButtonClass = (active: boolean) =>
  `h-16 w-16 rounded flex items-center justify-center text-2xl font-bold transition-colors motion-reduce:transition-none ${
    active
      ? "bg-mint text-deep ring-2 ring-forest"
      : "bg-forest text-mint hover:bg-deep"
  }`;

const DOOR_HIT_TOLERANCE = 12;

const DOOR_STATUS_MESSAGES: Record<
  Exclude<DoorPlacementStatus, "valid">,
  UserMessage
> = {
  outside: failure(
    "No hay una figura cerrada en ese punto. Haz clic dentro de una figura o junto a su borde."
  ),
  "closed-only": failure(
    "Las puertas solo se pueden añadir a figuras cerradas."
  ),
  "short-edge": failure(
    "Ese borde es demasiado corto para una puerta. Prueba en otro tramo."
  ),
  overlap: failure(
    "Ya hay una puerta en ese tramo. Mueve el cursor unos píxeles a lo largo del borde."
  ),
  max: failure(`Esta figura ya tiene el máximo de ${DOOR_MAX_PER_SHAPE} puertas.`),
};

const DOOR_STATUS_HINTS: Record<Exclude<DoorPlacementStatus, "valid">, string> = {
  outside: "Fuera de una figura cerrada",
  "closed-only": "Las líneas no admiten puertas",
  "short-edge": "Borde demasiado corto",
  overlap: "Ya hay una puerta aquí",
  max: "Máximo de puertas alcanzado",
};

function CompassRoseKonva() {
  const ticks = getCompassTicks();
  const north = getCompassNorthPoints();
  const [southStart, southEnd] = getCompassSouthLine();
  const label = getCompassLabelPosition();
  return (
    <Group listening={false}>
      <Circle
        x={COMPASS_STYLE.centerX}
        y={COMPASS_STYLE.centerY}
        radius={COMPASS_STYLE.radius}
        fill={COMPASS_STYLE.disc}
        stroke={COMPASS_STYLE.discStroke}
        strokeWidth={COMPASS_STYLE.discStrokeWidth}
      />
      <Circle
        x={COMPASS_STYLE.centerX}
        y={COMPASS_STYLE.centerY}
        radius={COMPASS_STYLE.ringRadius}
        stroke={COMPASS_STYLE.ring}
        strokeWidth={COMPASS_STYLE.ringStrokeWidth}
      />
      {ticks.map((tick, index) => (
        <Line
          key={`compass-tick-${index}`}
          points={[
            tick.start.x,
            tick.start.y,
            tick.end.x,
            tick.end.y,
          ]}
          stroke={tick.major ? COMPASS_STYLE.majorTick : COMPASS_STYLE.minorTick}
          strokeWidth={
            tick.major
              ? COMPASS_STYLE.majorTickWidth
              : COMPASS_STYLE.minorTickWidth
          }
        />
      ))}
      <Line
        points={[southStart.x, southStart.y, southEnd.x, southEnd.y]}
        stroke={COMPASS_STYLE.south}
        strokeWidth={COMPASS_STYLE.southWidth}
        lineCap="round"
      />
      <Line
        points={north.flatMap((point) => [point.x, point.y])}
        closed
        fill={COMPASS_STYLE.north}
        stroke={COMPASS_STYLE.northStroke}
        strokeWidth={COMPASS_STYLE.northStrokeWidth}
      />
      <Text
        x={label.x - 12}
        y={label.y - 8}
        width={24}
        height={16}
        text="N"
        align="center"
        verticalAlign="middle"
        fontFamily={COMPASS_STYLE.labelFontFamily}
        fontSize={COMPASS_STYLE.labelFontSize}
        fontStyle="bold"
        fill={COMPASS_STYLE.label}
        listening={false}
      />
    </Group>
  );
}

type DoorGlyphProps = {
  points: number[];
  door: Door;
  ghost?: boolean;
  invalid?: boolean;
  emphasized?: boolean;
};

function DoorGlyph({
  points,
  door,
  ghost = false,
  invalid = false,
  emphasized = false,
}: DoorGlyphProps) {
  const visual = getDoorVisual(points, door);
  if (!visual) return null;

  const { hinge, end, tip, width } = visual;
  const halo = invalid ? DOOR_STYLE.invalidHalo : DOOR_STYLE.halo;
  const accent = invalid ? DOOR_STYLE.invalidAccent : DOOR_STYLE.accent;
  const barWidth = ghost
    ? emphasized
      ? DOOR_STYLE.ghostEmphasizedBarWidth
      : DOOR_STYLE.ghostBarWidth
    : emphasized
      ? DOOR_STYLE.emphasizedBarWidth
      : DOOR_STYLE.barWidth;
  const arcHaloWidth = ghost
    ? DOOR_STYLE.ghostArcHaloWidth
    : DOOR_STYLE.arcHaloWidth;
  const arcWidth = ghost ? DOOR_STYLE.ghostArcWidth : DOOR_STYLE.arcWidth;
  const leafHaloWidth = emphasized
    ? DOOR_STYLE.emphasizedLeafHaloWidth
    : DOOR_STYLE.leafHaloWidth;
  const leafWidth = emphasized
    ? DOOR_STYLE.emphasizedLeafWidth
    : DOOR_STYLE.leafWidth;
  const dash = ghost ? [8, 6] : undefined;

  return (
    <>
      <Line
        points={[hinge.x, hinge.y, end.x, end.y]}
        stroke={halo}
        strokeWidth={barWidth + DOOR_STYLE.barHaloExtra}
        lineCap="round"
        dash={dash}
        listening={false}
      />
      <Line
        points={[hinge.x, hinge.y, end.x, end.y]}
        stroke={accent}
        strokeWidth={barWidth}
        lineCap="round"
        dash={dash}
        hitStrokeWidth={ghost ? 0 : 20}
        listening={!ghost}
      />
      <Path
        data={doorArcPath(hinge, width, tip, end)}
        stroke={halo}
        strokeWidth={arcHaloWidth}
        listening={false}
      />
      <Path
        data={doorArcPath(hinge, width, tip, end)}
        stroke={accent}
        strokeWidth={arcWidth}
        listening={false}
      />
      <Line
        points={[hinge.x, hinge.y, tip.x, tip.y]}
        stroke={halo}
        strokeWidth={leafHaloWidth}
        lineCap="round"
        listening={false}
      />
      <Line
        points={[hinge.x, hinge.y, tip.x, tip.y]}
        stroke={accent}
        strokeWidth={leafWidth}
        lineCap="round"
        listening={false}
      />
      <Circle
        x={hinge.x}
        y={hinge.y}
        radius={
          emphasized ? DOOR_STYLE.emphasizedHingeRadius : DOOR_STYLE.hingeRadius
        }
        fill={accent}
        stroke={halo}
        strokeWidth={DOOR_STYLE.hingeStrokeWidth}
        listening={false}
      />
    </>
  );
}

export default function Mapa({ owner }: { owner: string }) {
const [Atajosvisible, setAtajosvisible] = useState(false);
  const reducedMotion = useReducedMotion();

  const stageRef = useRef<Konva.Stage>(null);
  const saveRef = useRef<() => void>(() => {});
  const gridLayerRef = useRef<Konva.Layer>(null);
  const nextId = useRef(1);
  const colorEditRef = useRef<{
    snapshot: MapHistorySnapshot;
    changed: boolean;
  } | null>(null);
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const infoDialogRef = useRef<HTMLDialogElement>(null);
  const areaNameInputRef = useRef<HTMLInputElement>(null);
  const labelInputRef = useRef<HTMLInputElement>(null);

  const marqueeStartRef = useRef<Point | null>(null);
  const marqueeRectRef = useRef<GeometryRect | null>(null);
  const marqueeActiveRef = useRef(false);
  const panModeRef = useRef(false);
  const rightPanRef = useRef<{
    stageX: number;
    stageY: number;
    startX: number;
    startY: number;
  } | null>(null);
  const rightPanMovedRef = useRef(false);
  const selectedIdsRef = useRef<number[]>([]);
  const shapesRef = useRef<Shape[]>([]);
  const undoStackRef = useRef<MapHistorySnapshot[]>([]);
  const redoStackRef = useRef<MapHistorySnapshot[]>([]);

  const [shapes, setShapes] = useState<Shape[]>([]);
  const [mapSize, setMapSize] = useState<MapSize>(DEFAULT_MAP_SIZE);
  const mapRect = useMemo<GeometryRect>(
    () => ({ x: 0, y: 0, width: mapSize.width, height: mapSize.height }),
    [mapSize.height, mapSize.width]
  );
  const [cloudBusy, setCloudBusy] = useState(true);
  const [backgroundSrc, setBackgroundSrc] = useState<string | null>(null);
  const [backgroundImage, setBackgroundImage] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!backgroundSrc) return;
    let active = true;
    const image = new window.Image();
    image.onload = () => { if (active) setBackgroundImage(image); };
    image.onerror = () => { if (active) setBackgroundImage(null); };
    image.src = backgroundSrc;
    return () => { active = false; };
  }, [backgroundSrc]);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.scale({ x: 1, y: 1 });
    stage.position({ x: 0, y: 0 });
    stage.batchDraw();
  }, [mapSize.height, mapSize.width]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [hoveredDoorKey, setHoveredDoorKey] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>("select");
  const [draftPoints, setDraftPoints] = useState<number[]>([]);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(
    null
  );
  const [fillColor, setFillColor] = useState<string>(MAP_PALETTE.forest);
  const [doorPreview, setDoorPreview] = useState<{
    shapeId: number;
    target: DoorTarget;
    status: DoorPlacementStatus;
  } | null>(null);
  const [doorMessage, setDoorMessage] = useState<UserMessage | null>(null);
  const [unionMessage, setUnionMessage] = useState<UserMessage | null>(null);
  const [sizeMessage, setSizeMessage] = useState<UserMessage | null>(null);
  const [sizeDraft, setSizeDraft] = useState<SelectionSizeDraft & { key: string }>({
    key: "",
    width: "",
    height: "",
  });
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [presetPreview, setPresetPreview] = useState<number[] | null>(null);
  const [marquee, setMarquee] = useState<GeometryRect | null>(null);
  const [panMode, setPanMode] = useState(false);
  const [selectionRotation, setSelectionRotation] = useState(0);
  const [infoDialogOpen, setInfoDialogOpen] = useState(false);
  const [areaShapeId, setAreaShapeId] = useState<number | null>(null);
  const areaNameForm = useForm<z.infer<typeof mapAreaNameFormSchema>>({
    resolver: zodResolver(mapAreaNameFormSchema),
    defaultValues: { name: "" },
    mode: "onBlur",
    shouldFocusError: true,
  });
  const resetAreaNameForm = areaNameForm.reset;
  const areaNameError = areaNameForm.formState.errors.name;
  const areaNameField = areaNameForm.register("name");
  const areaNameErrorId = useId();
  const [areaPanelOpen, setAreaPanelOpen] = useState(false);
  const [labelEditor, setLabelEditor] = useState<{
    shapeId: number;
    left: number;
    top: number;
    width: number;
    value: string;
  } | null>(null);

  useEffect(() => {
    if (labelEditor) {
      labelInputRef.current?.focus();
    }
  }, [labelEditor]);

  useEffect(() => {
    shapesRef.current = shapes;
  }, [shapes]);

  useEffect(() => {
    if (!doorMessage) return;
    const timer = setTimeout(() => setDoorMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [doorMessage]);

  useEffect(() => {
    if (!unionMessage) return;
    const timer = setTimeout(() => setUnionMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [unionMessage]);

  useEffect(() => {
    if (!sizeMessage) return;
    const timer = setTimeout(() => setSizeMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [sizeMessage]);

  useEffect(() => {
    return subscribeAreaStorage(() => {
      setShapes((prev) => {
        let changed = false;
        const next = prev.map((shape) => {
          if (!shape.areaId) return shape;
          const area = getArea(shape.areaId);
          if (!area || area.name === shape.name) return shape;
          changed = true;
          return { ...shape, name: area.name };
        });
        if (changed) shapesRef.current = next;
        return changed ? next : prev;
      });
    });
  }, []);

  const applySelection = useCallback((ids: number[]) => {
    const next = Array.from(new Set(ids));
    selectedIdsRef.current = next;
    setSelectedIds(next);
    setSelectionRotation(0);
  }, []);

  const changeTool = useCallback((next: Tool) => {
    if (next !== "door") {
      setDoorPreview(null);
      setDoorMessage(null);
      setHoveredDoorKey(null);
    }
    setTool(next);
  }, []);

  const activateTool = useCallback(
    (next: Tool) => {
      changeTool(next);
      setDraftPoints([]);
      setCursorPos(null);
      setPresetPreview(null);
    },
    [changeTool]
  );

  const registerSave = useCallback((save: () => void) => {
    saveRef.current = save;
  }, []);

  const captureSnapshot = useCallback(
    (areas: AreaRecord[] = []) =>
      createHistorySnapshot(shapesRef.current, selectedIdsRef.current, areas),
    []
  );

  const pushUndoSnapshot = useCallback((snapshot: MapHistorySnapshot) => {
    undoStackRef.current = pushHistorySnapshot(undoStackRef.current, snapshot);
    redoStackRef.current = [];
  }, []);

  const recordUndo = useCallback(
    (areas: AreaRecord[] = []) => pushUndoSnapshot(captureSnapshot(areas)),
    [captureSnapshot, pushUndoSnapshot]
  );

  const resetHistory = useCallback(() => {
    undoStackRef.current = [];
    redoStackRef.current = [];
  }, []);

  const restoreSnapshot = useCallback(
    (snapshot: MapHistorySnapshot) => {
      const copy = createHistorySnapshot(
        snapshot.shapes,
        snapshot.selection,
        snapshot.areas
      );

      for (const area of copy.areas) upsertArea(area);

      const next = copy.shapes;
      for (const shape of next) {
        if (!shape.areaId) continue;
        const area = getArea(shape.areaId);
        if (!area) continue;
        if (shape.name && area.name !== shape.name) {
          updateAreaName(shape.areaId, shape.name);
        }
        updateAreaShape(shape.areaId, shapeSnapshot(shape));
      }

      shapesRef.current = next;
      setShapes(next);

      const ids = new Set(next.map((shape) => shape.id));
      applySelection(copy.selection.filter((id) => ids.has(id)));
      setDraftPoints([]);
      setGuides([]);
      setPresetPreview(null);
      setLabelEditor(null);
      setInfoDialogOpen(false);
      setAreaShapeId(null);
      resetAreaNameForm({ name: "" });
      changeTool("select");
    },
    [applySelection, changeTool, resetAreaNameForm]
  );

  const undo = useCallback(() => {
    const { snapshot, rest } = popHistorySnapshot(undoStackRef.current);
    if (!snapshot) return;

    undoStackRef.current = rest;
    redoStackRef.current = pushHistorySnapshot(
      redoStackRef.current,
      captureSnapshot()
    );
    restoreSnapshot(snapshot);
  }, [captureSnapshot, restoreSnapshot]);

  const redo = useCallback(() => {
    const { snapshot, rest } = popHistorySnapshot(redoStackRef.current);
    if (!snapshot) return;

    redoStackRef.current = rest;
    undoStackRef.current = pushHistorySnapshot(
      undoStackRef.current,
      captureSnapshot()
    );
    restoreSnapshot(snapshot);
  }, [captureSnapshot, restoreSnapshot]);

  const replaceShapes = useCallback((loaded: Shape[]) => {
    nextId.current = Math.max(0, ...loaded.map((shape) => shape.id)) + 1;
    shapesRef.current = loaded;
    resetHistory();
    setShapes(loaded); applySelection([]); setDraftPoints([]);
  }, [applySelection, setShapes, setDraftPoints, resetHistory]);

  const cacheBeforeArea = useCallback((nextShapes: Shape[]) => {
    const workspace = cachedWorkspace();
    if (workspace) cacheWorkspace({ ...workspace, shapes: nextShapes });
    for (const shape of nextShapes) if (shape.areaId) updateAreaShape(shape.areaId, shapeSnapshot(shape));
  }, []);

  useEffect(() => {
    if (persistTimerRef.current) clearTimeout(persistTimerRef.current);

    const areaShapes = shapes.filter((shape) => shape.areaId);
    if (areaShapes.length === 0) return;

    persistTimerRef.current = setTimeout(() => {
      for (const shape of areaShapes) {
        updateAreaShape(shape.areaId!, shapeSnapshot(shape));
      }
    }, 350);

    return () => {
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
    };
  }, [shapes]);

  useEffect(() => {
    const dialog = infoDialogRef.current;
    if (!dialog) return;

    if (infoDialogOpen && !dialog.open) {
      dialog.showModal();
      requestAnimationFrame(() => {
        areaNameInputRef.current?.focus();
        areaNameInputRef.current?.select();
      });
    } else if (!infoDialogOpen && dialog.open) {
      dialog.close();
    }
  }, [infoDialogOpen]);

  const getSnapThreshold = () =>
    SNAP_DISTANCE / (stageRef.current?.scaleX() ?? 1);

  const getOtherPoints = (id: number) =>
    shapes.filter((shape) => shape.id !== id).map((shape) => shape.points);

  const getOtherPointsExcluding = (ids: number[]) =>
    shapes
      .filter((shape) => !ids.includes(shape.id))
      .map((shape) => shape.points);

  const getMapPoint = () => {
    const stage = stageRef.current;
    if (!stage) return null;

    const pointer = stage.getRelativePointerPosition();
    if (!pointer) return null;

    const snapped = snapPoint({
      point: { x: pointer.x, y: pointer.y },
      others: shapes.map((shape) => shape.points),
      threshold: getSnapThreshold(),
      enabled: snapEnabled,
    });

    return clampPointToRect(
      { x: snapped.x, y: snapped.y },
      mapRect
    );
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

  const updateDoorPreview = (point: Point | null) => {
    if (!point || tool !== "door" || panModeRef.current) {
      setDoorPreview(null);
      return;
    }

    const placement = resolveDoorPlacement(
      shapesRef.current,
      point,
      getDoorTolerance()
    );

    if (!placement.target || placement.shapeId === null) {
      setDoorPreview(null);
      if (placement.status === "valid") setDoorMessage(null);
      return;
    }

    setDoorPreview({
      shapeId: placement.shapeId,
      target: placement.target,
      status: placement.status,
    });
    if (placement.status === "valid") setDoorMessage(null);
  };

  const beginColorEdit = () => {
    if (colorEditRef.current || selectedIdsRef.current.length === 0) return;
    colorEditRef.current = { snapshot: captureSnapshot(), changed: false };
  };

  const applyColor = (color: string) => {
    setFillColor(color);
    if (selectedIdsRef.current.length === 0) return;
    setShapes((prev) =>
      withShapeColor(prev, selectedIdsRef.current, color)
    );
    if (colorEditRef.current) colorEditRef.current.changed = true;
  };

  const commitColorEdit = () => {
    const edit = colorEditRef.current;
    colorEditRef.current = null;
    if (edit?.changed) pushUndoSnapshot(edit.snapshot);
  };

  const addPresetShape = (kind: "square" | "triangle", x: number, y: number) => {
    const center = getPresetCenter(kind, x, y, mapRect);
    const points = buildPresetPoints(kind, center.x, center.y);
    recordUndo();
    const id = nextId.current++;

    setShapes((prev) => [...prev, { id, kind, points, fill: fillColor }]);
    setDraftPoints([]);
    applySelection([id]);
    changeTool("select");
  };

  const addLine = (x1: number, y1: number, x2: number, y2: number) => {
    recordUndo();
    const id = nextId.current++;

    setShapes((prev) => [
      ...prev,
      { id, kind: "line", points: [x1, y1, x2, y2] },
    ]);
    setDraftPoints([]);
    applySelection([id]);
    changeTool("select");
  };

  const finishPolygon = useCallback(
    (points: number[]) => {
      const clean: number[] = [];

      for (let i = 0; i < points.length; i += 2) {
        const x = points[i];
        const y = points[i + 1];
        const lastX = clean[clean.length - 2];
        const lastY = clean[clean.length - 1];

        if (
          clean.length >= 2 &&
          Math.abs(lastX - x) < 0.5 &&
          Math.abs(lastY - y) < 0.5
        ) {
          continue;
        }

        clean.push(x, y);
      }

      if (clean.length < 6) return;

      recordUndo();
      const id = nextId.current++;
      setShapes((prev) => [
        ...prev,
        { id, kind: "polygon", points: clean, fill: fillColor },
      ]);
      setDraftPoints([]);
      applySelection([id]);
      changeTool("select");
    },
    [applySelection, changeTool, fillColor, recordUndo, setDraftPoints]
  );

  const handleDeleteSelected = useCallback(() => {
    if (selectedIdsRef.current.length === 0) return;
    const ids = new Set(selectedIdsRef.current);
    const areas: AreaRecord[] = [];

    for (const shape of shapes) {
      if (!ids.has(shape.id) || !shape.areaId) continue;
      const area = getArea(shape.areaId);
      if (area) areas.push(area);
      deleteArea(shape.areaId);
    }

    recordUndo(areas);
    setShapes((prev) => prev.filter((shape) => !ids.has(shape.id)));
    applySelection([]);
  }, [applySelection, recordUndo, shapes]);

  const handleUnionSelected = useCallback(() => {
    const current = shapesRef.current;
    const selected = current.filter((shape) =>
      selectedIdsRef.current.includes(shape.id)
    );
    const result = unionShapes(selected, mapRect);
    if (!result.ok) {
      setUnionMessage(failure(unionRejectionMessage(result.reason)));
      return;
    }

    const ids = new Set(result.removedIds);
    const areas: AreaRecord[] = [];
    for (const shape of selected) {
      if (!shape.areaId) continue;
      const area = getArea(shape.areaId);
      if (area) areas.push(area);
    }
    const insertAt = Math.min(
      ...current.map((shape, index) => (ids.has(shape.id) ? index : Infinity))
    );
    recordUndo(areas);

    const merged: Shape = { ...result.shape, id: nextId.current++ };
    const next = current.filter((shape) => !ids.has(shape.id));
    next.splice(Number.isFinite(insertAt) ? insertAt : next.length, 0, merged);
    cacheBeforeArea(next);
    shapesRef.current = next;
    setShapes(next);
    applySelection([merged.id]);
    setUnionMessage(success("Figuras unidas correctamente."));
  }, [applySelection, cacheBeforeArea, mapRect, recordUndo]);

  const snapSessionRef = useRef(createSnapSession());

  const clipboardRef = useRef<{ shapes: Shape[] } | null>(null);
  const pasteOffsetRef = useRef(0);
  const nodePreviewRef = useRef<{ shapeId: number; edge: number; point: Point } | null>(null);
  const [nodePreview, setNodePreview] = useState<Point | null>(null);
  const scaleDragRef = useRef<{
    handle: ScaleHandle;
    ids: number[];
    points: Record<number, number[]>;
    bounds: { minX: number; minY: number; maxX: number; maxY: number };
    center: Point;
    start: Point;
    startDist: number;
    startDir: Point;
    snapshot: ReturnType<typeof createHistorySnapshot>;
    moved: boolean;
  } | null>(null);

  const shapeDragOriginRef = useRef<{
    ids: number[];
    points: Record<number, number[]>;
    startPointer: Point;
    snapshot: MapHistorySnapshot;
    lastDx: number;
    lastDy: number;
  } | null>(null);

  const vertexDragOriginRef = useRef<{
    id: number;
    anchor: number;
    original: Point;
    startPointer: Point;
    snapshot: MapHistorySnapshot;
    moved: boolean;
  } | null>(null);

  const rotateOriginRef = useRef<{
    ids: number[];
    points: Record<number, number[]>;
    rotations: Record<number, number>;
    center: Point;
    rotation: number;
    startPointerAngle: number;
    handleRadius: number;
    appliedDelta: number;
    snapshot: MapHistorySnapshot;
  } | null>(null);

  const handleShapeDragStart = (shape: Shape) => {
    const currentIds = selectedIdsRef.current;
    const ids = currentIds.includes(shape.id) ? currentIds : [shape.id];

    if (!currentIds.includes(shape.id)) {
      applySelection([shape.id]);
    }

    const points: Record<number, number[]> = {};
    for (const item of shapes) {
      if (ids.includes(item.id)) {
        points[item.id] = [...item.points];
      }
    }

    const startPointer =
      stageRef.current?.getRelativePointerPosition() ?? { x: 0, y: 0 };
    clearSnapSession(snapSessionRef.current);
    shapeDragOriginRef.current = {
      ids,
      points,
      startPointer,
      snapshot: captureSnapshot(),
      lastDx: 0,
      lastDy: 0,
    };
  };

  const handleShapeDragMove = (
    id: number,
    e: Konva.KonvaEventObject<DragEvent>
  ) => {
    const origin = shapeDragOriginRef.current;
    const stage = stageRef.current;
    if (!origin || !origin.points[id] || !stage) return;

    const pointer = stage.getRelativePointerPosition();
    if (!pointer) return;

    e.target.position({ x: 0, y: 0 });

    const rawDx = pointer.x - origin.startPointer.x;
    const rawDy = pointer.y - origin.startPointer.y;
    const combined = origin.ids.flatMap((itemId) => origin.points[itemId]);
    const snapped = snapTranslationWithSession(snapSessionRef.current, {
      points: combined,
      dx: rawDx,
      dy: rawDy,
      others: getOtherPointsExcluding(origin.ids),
      threshold: getSnapThreshold(),
      enabled: snapEnabled,
    });
    const clamped = clampTranslationToBounds({
      points: combined,
      dx: snapped.dx,
      dy: snapped.dy,
      rect: mapRect,
    });

    origin.lastDx = clamped.dx;
    origin.lastDy = clamped.dy;
    setGuides(snapped.guides);
    setShapes((prev) =>
      prev.map((shape) => {
        const original = origin.points[shape.id];
        if (!original) return shape;
        return {
          ...shape,
          points: original.map((value, index) =>
            value + (index % 2 === 0 ? clamped.dx : clamped.dy)
          ),
        };
      })
    );
  };

  const handleShapeDragEnd = (e: Konva.KonvaEventObject<DragEvent>) => {
    e.target.position({ x: 0, y: 0 });
    const origin = shapeDragOriginRef.current;
    if (origin && (Math.abs(origin.lastDx) > 0.01 || Math.abs(origin.lastDy) > 0.01)) {
      pushUndoSnapshot(origin.snapshot);
    }
    shapeDragOriginRef.current = null;
    clearSnapSession(snapSessionRef.current);
    setGuides([]);
  };

  const handleVertexDragStart = (id: number, anchor: number) => {
    const stage = stageRef.current;
    const shape = shapes.find((item) => item.id === id);
    if (!stage || !shape) return;

    const pointer = stage.getRelativePointerPosition();
    if (!pointer) return;

    clearSnapSession(snapSessionRef.current);
    vertexDragOriginRef.current = {
      id,
      anchor,
      original: {
        x: shape.points[anchor * 2],
        y: shape.points[anchor * 2 + 1],
      },
      startPointer: pointer,
      snapshot: captureSnapshot(),
      moved: false,
    };
  };

  const handleVertexDrag = (
    id: number,
    anchor: number,
    e: Konva.KonvaEventObject<DragEvent>
  ) => {
    const origin = vertexDragOriginRef.current;
    const stage = stageRef.current;
    if (!origin || origin.id !== id || origin.anchor !== anchor || !stage) {
      return;
    }

    const pointer = stage.getRelativePointerPosition();
    if (!pointer) return;

    const raw = {
      x: origin.original.x + pointer.x - origin.startPointer.x,
      y: origin.original.y + pointer.y - origin.startPointer.y,
    };
    const snapped = snapVertexWithSession(snapSessionRef.current, {
      points: [raw.x, raw.y],
      dx: 0,
      dy: 0,
      others: getOtherPoints(id),
      threshold: getSnapThreshold(),
      enabled: snapEnabled,
    });
    const finalPoint = clampPointToRect(
      { x: snapped.dx + raw.x, y: snapped.dy + raw.y },
      mapRect
    );

    origin.moved =
      Math.abs(finalPoint.x - origin.original.x) > 0.01 ||
      Math.abs(finalPoint.y - origin.original.y) > 0.01;
    e.target.position(finalPoint);
    setGuides(snapped.guides);
    setShapes((prev) =>
      prev.map((shape) => {
        if (shape.id !== id) return shape;
        const points = [...shape.points];
        points[anchor * 2] = finalPoint.x;
        points[anchor * 2 + 1] = finalPoint.y;
        return { ...shape, points };
      })
    );
  };

  const handleVertexDragEnd = () => {
    const origin = vertexDragOriginRef.current;
    if (origin) {
      if (origin.moved) pushUndoSnapshot(origin.snapshot);
      setShapes((prev) =>
        prev.map((shape) =>
          shape.id === origin.id && shape.doors?.length
            ? {
                ...shape,
                doors: normalizeDoors(shape.doors, shape.points, shape.kind),
              }
            : shape
        )
      );
    }
    vertexDragOriginRef.current = null;
    clearSnapSession(snapSessionRef.current);
    setGuides([]);
  };

  const handleRotateStart = () => {
    const stage = stageRef.current;
    const ids = selectedIdsRef.current;
    const selected = shapes.filter((shape) => ids.includes(shape.id));
    if (!stage || selected.length === 0) return;

    const combined = selected.flatMap((shape) => shape.points);
    const center = getCentroid(combined);
    const pointer = stage.getRelativePointerPosition();
    const startPointerAngle = pointer
      ? Math.atan2(pointer.y - center.y, pointer.x - center.x)
      : -Math.PI / 2;

    const points: Record<number, number[]> = {};
    const rotations: Record<number, number> = {};
    for (const shape of selected) {
      points[shape.id] = [...shape.points];
      rotations[shape.id] = shape.rotation ?? 0;
    }

    rotateOriginRef.current = {
      ids,
      points,
      rotations,
      center,
      rotation:
        ids.length === 1 ? rotations[selected[0].id] : selectionRotation,
      startPointerAngle,
      handleRadius: getMaxRadius(combined, center) + ROTATE_HANDLE_OFFSET,
      appliedDelta: 0,
      snapshot: captureSnapshot(),
    };
  };

  const handleRotateMove = (e: Konva.KonvaEventObject<DragEvent>) => {
    const origin = rotateOriginRef.current;
    const stage = stageRef.current;
    if (!origin || !stage) return;

    const pointer = stage.getRelativePointerPosition();
    if (!pointer) return;

    const pointerAngle = Math.atan2(
      pointer.y - origin.center.y,
      pointer.x - origin.center.x
    );
    let delta = pointerAngle - origin.startPointerAngle;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;

    let rotation = origin.rotation + delta;

    if (!e.evt.altKey) {
      rotation = Math.round(rotation / ROTATION_STEP) * ROTATION_STEP;
    }

    const appliedDelta = rotation - origin.rotation;
    const combined = origin.ids.flatMap((id) =>
      rotatePoints(origin.points[id], origin.center, appliedDelta)
    );

    if (!pointsWithinRect(combined, mapRect)) {
      const currentRotation = origin.rotation + origin.appliedDelta;
      e.target.position({
        x: origin.center.x + Math.sin(currentRotation) * origin.handleRadius,
        y: origin.center.y - Math.cos(currentRotation) * origin.handleRadius,
      });
      return;
    }

    origin.appliedDelta = appliedDelta;
    setShapes((prev) =>
      prev.map((shape) => {
        const original = origin.points[shape.id];
        if (!original) return shape;
        return {
          ...shape,
          points: rotatePoints(original, origin.center, appliedDelta),
          rotation: (origin.rotations[shape.id] ?? 0) + appliedDelta,
        };
      })
    );

    if (origin.ids.length > 1) {
      setSelectionRotation(rotation);
    }

    e.target.position({
      x: origin.center.x + Math.sin(rotation) * origin.handleRadius,
      y: origin.center.y - Math.cos(rotation) * origin.handleRadius,
    });
  };

  const handleRotateEnd = () => {
    const origin = rotateOriginRef.current;
    if (origin && Math.abs(origin.appliedDelta) > 0.01) {
      pushUndoSnapshot(origin.snapshot);
    }
    rotateOriginRef.current = null;
    setGuides([]);
  };

  const rotateSelectedBy = useCallback(
    (delta: number) => {
      const ids = selectedIdsRef.current;
      const selected = shapes.filter((shape) => ids.includes(shape.id));
      if (selected.length === 0) return;

      const combined = selected.flatMap((shape) => shape.points);
      const center = getCentroid(combined);
      const rotated = selected.flatMap((shape) =>
        rotatePoints(shape.points, center, delta)
      );

      if (!pointsWithinRect(rotated, mapRect)) return;

      recordUndo();
      setShapes((prev) =>
        prev.map((shape) => {
          if (!ids.includes(shape.id)) return shape;
          return {
            ...shape,
            points: rotatePoints(shape.points, center, delta),
            rotation: (shape.rotation ?? 0) + delta,
          };
        })
      );

      if (ids.length > 1) {
        setSelectionRotation((current) => current + delta);
      }
    },
    [mapRect, recordUndo, shapes]
  );


  const copySelection = useCallback((cut = false) => {
    const ids = new Set(selectedIdsRef.current);
    const selected = shapesRef.current.filter((s) => ids.has(s.id));
    if (selected.length === 0) return;
    clipboardRef.current = {
      shapes: selected.map((s) => ({
        ...s,
        serverId: undefined,
        areaId: undefined,
        points: [...s.points],
        doors: s.doors?.map((d) => ({ ...d })),
      })),
    };
    pasteOffsetRef.current = 0;
    if (cut) {
      const areas = selected
        .map((s) => (s.areaId ? getArea(s.areaId) : null))
        .filter((a): a is AreaRecord => Boolean(a));
      for (const s of selected) if (s.areaId) deleteArea(s.areaId);
      recordUndo(areas);
      const next = shapesRef.current.filter((s) => !ids.has(s.id));
      shapesRef.current = next;
      setShapes(next);
      applySelection([]);
    }
  }, [applySelection, recordUndo]);

  const pasteClipboard = useCallback((at?: Point | null) => {
    const clip = clipboardRef.current;
    if (!clip || clip.shapes.length === 0) return;
    pasteOffsetRef.current += 24;
    const off = pasteOffsetRef.current;
    const baseX = clip.shapes[0].points[0] ?? 0;
    const baseY = clip.shapes[0].points[1] ?? 0;
    let created = clip.shapes.map((src) => {
      const id = nextId.current++;
      const dx = at ? at.x - baseX + off : off;
      const dy = at ? at.y - baseY + off : off;
      return {
        ...src,
        id,
        points: src.points.map((v, i) => v + (i % 2 === 0 ? dx : dy)),
        doors: src.doors?.map((d) => ({ ...d })),
      } as Shape;
    });
    const combined = created.flatMap((s) => s.points);
    const bounds = getBounds(combined);
    let sx = 0, sy = 0;
    if (bounds.minX < mapRect.x) sx = mapRect.x - bounds.minX;
    if (bounds.minY < mapRect.y) sy = mapRect.y - bounds.minY;
    if (bounds.maxX + sx > mapRect.x + mapRect.width) sx = mapRect.x + mapRect.width - bounds.maxX;
    if (bounds.maxY + sy > mapRect.y + mapRect.height) sy = mapRect.y + mapRect.height - bounds.maxY;
    created = created.map((s) => {
      const pts = s.points.map((v, i) => v + (i % 2 === 0 ? sx : sy));
      return { ...s, points: pts, doors: s.doors ? normalizeDoors(s.doors, pts, s.kind) : undefined };
    });
    recordUndo();
    const next = [...shapesRef.current, ...created];
    shapesRef.current = next;
    setShapes(next);
    applySelection(created.map((s) => s.id));
  }, [applySelection, mapRect, recordUndo]);

  const scaleSelectionBy = useCallback((factor: number) => {
    const ids = selectedIdsRef.current;
    const selected = shapesRef.current.filter((s) => ids.includes(s.id));
    if (selected.length === 0) return;
    const center = getCentroid(selected.flatMap((s) => s.points));
    const scaled: Record<number, number[]> = {};
    for (const s of selected) scaled[s.id] = scalePointsFromAnchor(s.points, center, factor, factor);
    const all = Object.values(scaled).flat();
    if (!pointsWithinRect(all, mapRect)) return;
    recordUndo();
    const next = shapesRef.current.map((s) => {
      const pts = scaled[s.id];
      if (!pts) return s;
      return { ...s, points: pts, doors: s.doors ? normalizeDoors(s.doors, pts, s.kind) : s.doors };
    });
    shapesRef.current = next;
    setShapes(next);
  }, [mapRect, recordUndo]);

  const projectToSegment = (p: Point, a: Point, b: Point) => {
    const abx = b.x - a.x, aby = b.y - a.y;
    const ab2 = abx * abx + aby * aby;
    if (ab2 < 1e-6) return { point: a, dist: Math.hypot(p.x - a.x, p.y - a.y) };
    let t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / ab2;
    t = Math.max(0.05, Math.min(0.95, t));
    const point = { x: a.x + abx * t, y: a.y + aby * t };
    return { point, dist: Math.hypot(p.x - point.x, p.y - point.y) };
  };

  const findNodeInsertion = (point: Point) => {
    const threshold = 12 / (stageRef.current?.scaleX() ?? 1);
    let best: { shapeId: number; edge: number; point: Point; dist: number } | null = null;
    for (const shape of shapesRef.current) {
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
  };

  const insertNodeAt = (shapeId: number, edge: number, point: Point) => {
    const shape = shapesRef.current.find((s) => s.id === shapeId);
    if (!shape) return;
    recordUndo();
    const next = shapesRef.current.map((s) => {
      if (s.id !== shapeId) return s;
      const idx = (edge + 1) * 2;
      const points = [...s.points.slice(0, idx), point.x, point.y, ...s.points.slice(idx)];
      let doors = s.doors ? s.doors.map((d) => ({ ...d })) : undefined;
      if (doors && s.kind !== "line") {
        doors = doors.map((d) => (d.edge > edge ? { ...d, edge: d.edge + 1 } : d));
        doors = normalizeDoors(doors, points, s.kind);
      }
      return { ...s, points, doors };
    });
    shapesRef.current = next;
    setShapes(next);
    applySelection([shapeId]);
  };

  const handleScaleDragStart = useCallback((handle: ScaleHandle, e: Konva.KonvaEventObject<DragEvent>) => {
    const ids = selectedIdsRef.current;
    const selected = shapesRef.current.filter((s) => ids.includes(s.id));
    const stage = e.target.getStage();
    if (!stage || selected.length === 0) return;
    const pointer = stage.getRelativePointerPosition();
    if (!pointer) return;
    const bounds = getCombinedBounds(selected.map((s) => s.points));
    const center = getCentroid(selected.flatMap((s) => s.points));
    const points: Record<number, number[]> = {};
    for (const s of selected) points[s.id] = [...s.points];
    const startDist = Math.max(1, Math.hypot(pointer.x - center.x, pointer.y - center.y));
    const startDir = { x: (pointer.x - center.x) / startDist || 1, y: (pointer.y - center.y) / startDist || 0 };
    scaleDragRef.current = { handle, ids, points, bounds, center, start: pointer, startDist, startDir, snapshot: captureSnapshot(), moved: false };
  }, [captureSnapshot]);

  const handleScaleDragMove = useCallback((handle: ScaleHandle, e: Konva.KonvaEventObject<DragEvent>) => {
    const origin = scaleDragRef.current;
    const stage = e.target.getStage();
    if (!origin || origin.handle !== handle || !stage) return;
    const pointer = stage.getRelativePointerPosition();
    if (!pointer) return;
    const evt = e.evt as MouseEvent;
    const symmetric = evt.altKey;
    const uniform = evt.shiftKey;
    const minS = 12;
    const bw = Math.max(minS, origin.bounds.maxX - origin.bounds.minX);
    const bh = Math.max(minS, origin.bounds.maxY - origin.bounds.minY);
    let anchor = { x: origin.center.x, y: origin.center.y };
    let sx = 1;
    let sy = 1;

    if (symmetric) {
      anchor = origin.center;
      const dx0 = origin.start.x - origin.center.x;
      const dy0 = origin.start.y - origin.center.y;
      const dx1 = pointer.x - origin.center.x;
      const dy1 = pointer.y - origin.center.y;
      const affectsX = handle.includes("e") || handle.includes("w");
      const affectsY = handle.includes("n") || handle.includes("s");
      const rx = Math.max(0.1, Math.abs(dx1) / Math.max(minS / 2, Math.abs(dx0) || bw / 2));
      const ry = Math.max(0.1, Math.abs(dy1) / Math.max(minS / 2, Math.abs(dy0) || bh / 2));
      if (affectsX && affectsY) {
        sx = rx; sy = ry;
      } else if (affectsX) {
        sx = rx; sy = affectsY ? ry : 1;
      } else if (affectsY) {
        sy = ry; sx = affectsX ? rx : 1;
      } else {
        const dist = Math.hypot(dx1, dy1);
        const f = Math.max(0.1, dist / origin.startDist);
        sx = f; sy = f;
      }
      if (uniform) {
        const f = (affectsX && affectsY) ? Math.max(sx, sy) : affectsX ? sx : affectsY ? sy : Math.max(sx, sy);
        sx = f; sy = f;
      }
      if (!affectsY && !uniform && !(affectsX && affectsY)) sy = 1;
      if (!affectsX && !uniform && !(affectsX && affectsY)) sx = 1;
    } else {
      const ax = handle.includes("w") ? origin.bounds.maxX : handle.includes("e") ? origin.bounds.minX : origin.center.x;
      const ay = handle.includes("n") ? origin.bounds.maxY : handle.includes("s") ? origin.bounds.minY : origin.center.y;
      anchor = { x: ax, y: ay };
      if (handle.includes("e")) sx = Math.max(0.1, (pointer.x - anchor.x) / bw);
      else if (handle.includes("w")) sx = Math.max(0.1, (anchor.x - pointer.x) / bw);
      else sx = 1;
      if (handle.includes("s")) sy = Math.max(0.1, (pointer.y - anchor.y) / bh);
      else if (handle.includes("n")) sy = Math.max(0.1, (anchor.y - pointer.y) / bh);
      else sy = 1;
      if (uniform) {
        const f = handle.includes("e") || handle.includes("w") ? sx : handle.includes("n") || handle.includes("s") ? sy : Math.max(sx, sy);
        sx = f; sy = f;
      }
      if ((handle === "n" || handle === "s") && !uniform) sx = 1;
      if ((handle === "e" || handle === "w") && !uniform) sy = 1;
    }

    const scaled: Record<number, number[]> = {};
    for (const id of origin.ids) {
      scaled[id] = scalePointsFromAnchor(origin.points[id], anchor, sx, sy);
    }
    const all = Object.values(scaled).flat();
    if (!pointsWithinRect(all, mapRect)) return;
    origin.moved = true;
    setShapes((prev) => prev.map((s) => {
      const pts = scaled[s.id];
      if (!pts) return s;
      return { ...s, points: pts, doors: s.doors ? normalizeDoors(s.doors, pts, s.kind) : s.doors };
    }));
    e.target.position(getScaleHandlePoint(getCombinedBounds(Object.values(scaled)), handle));
  }, [mapRect]);

  const handleScaleDragEnd = useCallback(() => {
    const origin = scaleDragRef.current;
    if (origin?.moved) pushUndoSnapshot(origin.snapshot);
    scaleDragRef.current = null;
  }, [pushUndoSnapshot]);

  const addDoorFromPlacement = (
    placement: ReturnType<typeof resolveDoorPlacement>
  ) => {
    if (!placement.target || placement.shapeId === null) {
      if (placement.status !== "valid") {
        setDoorMessage(DOOR_STATUS_MESSAGES[placement.status]);
      }
      return;
    }

    if (placement.status !== "valid") {
      setDoorMessage(DOOR_STATUS_MESSAGES[placement.status]);
      return;
    }

    const shape = shapesRef.current.find(
      (item) => item.id === placement.shapeId
    );
    if (!shape) return;

    const door = createDoor(shape.points, placement.target);
    recordUndo();
    const nextShapes = shapesRef.current.map((item) =>
      item.id === shape.id
        ? { ...item, doors: [...(item.doors ?? []), door] }
        : item
    );
    shapesRef.current = nextShapes;
    setShapes(nextShapes);
    applySelection([shape.id]);
    setDoorMessage(null);
    updateDoorPreview(getRawMapPoint());
  };

  const removeDoor = (shapeId: number, doorId: string) => {
    recordUndo();
    const nextShapes = shapesRef.current.map((shape) =>
      shape.id === shapeId
        ? {
            ...shape,
            doors: (shape.doors ?? []).filter((door) => door.id !== doorId),
          }
        : shape
    );
    shapesRef.current = nextShapes;
    setShapes(nextShapes);
  };

  const toggleDoorSwing = (shapeId: number, doorId: string) => {
    recordUndo();
    setShapes((prev) =>
      prev.map((shape) =>
        shape.id === shapeId
          ? {
              ...shape,
              doors: (shape.doors ?? []).map((door): Door =>
                door.id === doorId
                  ? { ...door, swing: door.swing === 1 ? -1 : 1 }
                  : door
              ),
            }
          : shape
      )
    );
  };

  const handleStageClick = () => {
    if (tool === "select") return;

    if (tool === "door") {
      const point = getRawMapPoint();
      if (!point) return;
      addDoorFromPlacement(
        resolveDoorPlacement(shapesRef.current, point, getDoorTolerance())
      );
      return;
    }

    const point = getMapPoint();
    if (!point) return;

    if (tool === "add-node") {
      const ins = findNodeInsertion(point);
      if (ins) insertNodeAt(ins.shapeId, ins.edge, ins.point);
      return;
    }

    if (tool === "square" || tool === "triangle") {
      addPresetShape(tool, point.x, point.y);
      return;
    }

    if (tool === "line") {
      if (draftPoints.length === 0) {
        setDraftPoints([point.x, point.y]);
      } else {
        addLine(draftPoints[0], draftPoints[1], point.x, point.y);
      }
      return;
    }

    const stage = stageRef.current;
    const scale = stage?.scaleX() ?? 1;

    if (draftPoints.length >= 6) {
      const distance = Math.hypot(
        point.x - draftPoints[0],
        point.y - draftPoints[1]
      );
      if (distance <= 12 / scale) {
        finishPolygon(draftPoints);
        return;
      }
    }

    setDraftPoints((prev) => [...prev, point.x, point.y]);
  };

  const handleStageDblClick = () => {
    if (tool === "polygon" && draftPoints.length >= 6) {
      finishPolygon(draftPoints);
    }
  };

  const handleStageMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (e.evt.button !== 0) return;
    if (tool !== "select" || panModeRef.current) return;
    if (e.target !== e.target.getStage()) return;

    const pointer = e.target.getStage()?.getRelativePointerPosition();
    if (!pointer) return;

    const start = clampPointToRect(pointer, mapRect);
    const rect: GeometryRect = { x: start.x, y: start.y, width: 0, height: 0 };

    marqueeStartRef.current = start;
    marqueeRectRef.current = rect;
    marqueeActiveRef.current = true;
    setMarquee(rect);
  };

  const handleStageMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (tool !== "select") {
      const point = tool === "door" ? getRawMapPoint() : getMapPoint();
      setCursorPos(point);
      updateDoorPreview(point);

      if (point && (tool === "square" || tool === "triangle")) {
        const center = getPresetCenter(
          tool,
          point.x,
          point.y,
          mapRect
        );
        setPresetPreview(buildPresetPoints(tool, center.x, center.y));
      } else {
        setPresetPreview(null);
      }

      if (point && tool === "add-node") {
        const ins = findNodeInsertion(point);
        nodePreviewRef.current = ins;
        setNodePreview(ins ? ins.point : null);
      } else {
        nodePreviewRef.current = null;
        setNodePreview(null);
      }
    } else {
      nodePreviewRef.current = null;
      setNodePreview(null);
    }

    const start = marqueeStartRef.current;
    if (!marqueeActiveRef.current || !start) return;

    const pointer = e.target.getStage()?.getRelativePointerPosition();
    if (!pointer) return;

    const end = clampPointToRect(pointer, mapRect);
    const rect: GeometryRect = {
      x: Math.min(start.x, end.x),
      y: Math.min(start.y, end.y),
      width: Math.abs(end.x - start.x),
      height: Math.abs(end.y - start.y),
    };

    marqueeRectRef.current = rect;
    setMarquee(rect);
  };

  const handleStageMouseUp = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!marqueeActiveRef.current) return;

    marqueeActiveRef.current = false;
    marqueeStartRef.current = null;
    const rect = marqueeRectRef.current;
    marqueeRectRef.current = null;
    setMarquee(null);

    const additive = e.evt.shiftKey || e.evt.metaKey || e.evt.ctrlKey;

    if (
      !rect ||
      (rect.width < MARQUEE_MIN_SIZE && rect.height < MARQUEE_MIN_SIZE)
    ) {
      if (!additive) applySelection([]);
      return;
    }

    const hits = shapes
      .filter((shape) => rectIntersectsBounds(rect, getBounds(shape.points)))
      .map((shape) => shape.id);

    applySelection(
      additive ? [...selectedIdsRef.current, ...hits] : hits
    );
  };

  const handleShapeMouseDown = (
    shape: Shape,
    e: Konva.KonvaEventObject<MouseEvent>
  ) => {
    if (e.evt.button !== 0 || panModeRef.current) return;

    const additive = e.evt.shiftKey || e.evt.metaKey || e.evt.ctrlKey;
    const current = selectedIdsRef.current;

    if (additive) {
      applySelection(
        current.includes(shape.id)
          ? current.filter((id) => id !== shape.id)
          : [...current, shape.id]
      );
      return;
    }

    if (!current.includes(shape.id)) {
      applySelection([shape.id]);
    }
  };

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;

    const oldScale = stage.scaleX();
    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const mousePointTo = {
      x: (pointer.x - stage.x()) / oldScale,
      y: (pointer.y - stage.y()) / oldScale,
    };

    const scaleBy = 1.05;
    const direction = e.evt.deltaY > 0 ? -1 : 1;
    const raw = direction > 0 ? oldScale * scaleBy : oldScale / scaleBy;
    const newScale = Math.min(4, Math.max(0.2, raw));

    stage.scale({ x: newScale, y: newScale });
    stage.position({
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    });
    stage.batchDraw();
  };

  const handleExport = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const gridLayer = gridLayerRef.current;
    const gridVisible = gridLayer?.visible() ?? false;
    gridLayer?.visible(false);

    const dataURL = stage.toDataURL({ pixelRatio: 2 });

    gridLayer?.visible(gridVisible);

    const link = document.createElement("a");
    link.download = "mapa.png";
    link.href = dataURL;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, []);

  const closeAreaInfo = () => {
    setInfoDialogOpen(false);
    resetAreaNameForm({ name: "" });
    setAreaShapeId(null);
  };

  const applyAreaName = (
    shapeId: number,
    value: string
  ): { ok: true } | { ok: false; error: string } => {
    const shape = shapes.find((item) => item.id === shapeId);
    if (!shape) return { ok: false, error: "La figura ya no existe en el mapa. Cierra este diálogo y selecciona otra." };

    const cleanName = value.trim();
    if (!cleanName) return { ok: false, error: "Escribe un nombre para el área." };

    if (shape.areaId) {
      if (!getArea(shape.areaId)) {
        return { ok: false, error: "El área ya no está disponible. Cierra este diálogo y selecciona la figura de nuevo." };
      }
      const result = updateAreaName(shape.areaId, cleanName);
      if (!result.ok) return result;

      recordUndo();
      const next = shapes.map((item) =>
        item.id === shape.id ? { ...item, name: cleanName } : item
      );
      setShapes(next);
      cacheBeforeArea(next);
      return { ok: true };
    }

    const record = createAreaRecord({
      name: cleanName,
      shape: shapeSnapshot(shape),
    });
    const result = upsertArea(record);
    if (!result.ok) return result;

    recordUndo();
    const next = shapes.map((item) =>
      item.id === shape.id
        ? { ...item, name: record.name, areaId: record.id }
        : item
    );
    setShapes(next);
    cacheBeforeArea(next);
    return { ok: true };
  };

  const openAreaInfo = () => {
    if (selectedIdsRef.current.length !== 1) return;

    const shape = shapes.find(
      (item) => item.id === selectedIdsRef.current[0]
    );
    if (!shape) return;

    setAreaShapeId(shape.id);
    resetAreaNameForm({ name: shape.name ?? "" });
    setInfoDialogOpen(true);
  };

  const handleAreaNameSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void areaNameForm.handleSubmit(({ name }) => {
      if (areaShapeId === null) return;

      const result = applyAreaName(areaShapeId, name);
      if (!result.ok) {
        areaNameForm.setError("name", { type: "server", message: result.error }, { shouldFocus: true });
        return;
      }

      areaNameForm.reset({ name });
      setInfoDialogOpen(false);
      setAreaShapeId(null);
    })(event);
  };

  const labelEditDoneRef = useRef(false);

  const startLabelEditor = (
    shape: Shape,
    event: Konva.KonvaEventObject<MouseEvent | TouchEvent>
  ) => {
    const stage = stageRef.current;
    if (!stage || !shape.name) return;

    const layout = getLabelLayout(shape, mapRect);
    if (!layout.visible) return;

    const scale = stage.scaleX() || 1;
    const position = event.target.getAbsolutePosition();
    labelEditDoneRef.current = false;
    applySelection([shape.id]);
    setLabelEditor({
      shapeId: shape.id,
      left: position.x,
      top: position.y,
      width: Math.max(120, layout.width * scale),
      value: shape.name,
    });
  };

  const commitLabelEditor = () => {
    if (!labelEditor || labelEditDoneRef.current) return;
    labelEditDoneRef.current = true;
    const editor = labelEditor;
    setLabelEditor(null);
    void applyAreaName(editor.shapeId, editor.value);
  };

  const cancelLabelEditor = () => {
    labelEditDoneRef.current = true;
    setLabelEditor(null);
  };

  const toggleSnap = useCallback(() => {
    setSnapEnabled((enabled) => !enabled);
  }, []);

  useEffect(() => {
    const container = stageRef.current?.container();
    if (!container) return;

    if (tool !== "select") {
      container.style.cursor = "crosshair";
    } else if (panMode) {
      container.style.cursor = "grab";
    } else {
      container.style.cursor = "default";
    }
  }, [tool, panMode]);

  useEffect(() => {
    const stage = stageRef.current;
    const container = stage?.container();
    if (!stage || !container) return;

    const resetCursor = () => {
      container.style.cursor =
        tool !== "select"
          ? "crosshair"
          : panModeRef.current
            ? "grab"
            : "default";
    };

    const handleMouseDown = (event: MouseEvent) => {
      if (event.button !== 2) return;
      event.preventDefault();
      rightPanRef.current = {
        stageX: stage.x(),
        stageY: stage.y(),
        startX: event.clientX,
        startY: event.clientY,
      };
      rightPanMovedRef.current = false;
      container.style.cursor = "grabbing";
    };

    const handleMouseMove = (event: MouseEvent) => {
      const origin = rightPanRef.current;
      if (!origin) return;
      if ((event.buttons & 2) === 0) {
        rightPanRef.current = null;
        resetCursor();
        return;
      }
      event.preventDefault();

      const dx = event.clientX - origin.startX;
      const dy = event.clientY - origin.startY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        rightPanMovedRef.current = true;
      }

      stage.position({ x: origin.stageX + dx, y: origin.stageY + dy });
      stage.batchDraw();
    };

    const handleMouseUp = (event: MouseEvent) => {
      if (event.button !== 2 || !rightPanRef.current) return;
      event.preventDefault();
      rightPanRef.current = null;
      resetCursor();
    };

    const handleContextMenu = (event: MouseEvent) => {
      event.preventDefault();
      if (rightPanMovedRef.current) event.stopImmediatePropagation();
    };

    const handleWindowBlur = () => {
      if (!rightPanRef.current) return;
      rightPanRef.current = null;
      resetCursor();
    };

    container.addEventListener("mousedown", handleMouseDown);
    container.addEventListener("contextmenu", handleContextMenu, true);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("blur", handleWindowBlur);

    return () => {
      container.removeEventListener("mousedown", handleMouseDown);
      container.removeEventListener("contextmenu", handleContextMenu, true);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("blur", handleWindowBlur);
      rightPanRef.current = null;
    };
  }, [tool]);

  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      const element = target as HTMLElement | null;
      return Boolean(
        element &&
          (element.tagName === "INPUT" ||
            element.tagName === "TEXTAREA" ||
            element.tagName === "SELECT" ||
            element.isContentEditable)
      );
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (cloudBusy) return;
      if (isTypingTarget(event.target)) return;

      if ((event.ctrlKey || event.metaKey) && event.code === "KeyZ") {
        if (infoDialogOpen || areaPanelOpen || labelEditor) return;
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }

      if (
        (event.ctrlKey || event.metaKey) &&
        !event.shiftKey &&
        event.code === "KeyS"
      ) {
        if (infoDialogOpen || areaPanelOpen || labelEditor) return;
        event.preventDefault();
        saveRef.current();
        return;
      }

      if (
        (event.ctrlKey || event.metaKey) &&
        event.shiftKey &&
        event.code === "KeyE"
      ) {
        event.preventDefault();
        handleExport();
        return;
      }

      if (
        (event.ctrlKey || event.metaKey) &&
        event.shiftKey &&
        event.code === "KeyA"
      ) {
        event.preventDefault();
        setAreaPanelOpen(true);
        return;
      }

      if (
        event.code === "KeyH" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !event.shiftKey
      ) {
        if (!event.repeat) {
          panModeRef.current = true;
          setPanMode(true);
        }
        return;
      }

      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.code === "KeyC") {
        event.preventDefault();
        copySelection(false);
        return;
      }
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.code === "KeyX") {
        event.preventDefault();
        copySelection(true);
        return;
      }
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.code === "KeyV") {
        event.preventDefault();
        pasteClipboard(stageRef.current?.getRelativePointerPosition() ?? null);
        return;
      }
      if (event.shiftKey && (event.key === "+" || event.key === "=" || event.code === "NumpadAdd")) {
        event.preventDefault();
        scaleSelectionBy(1.1);
        return;
      }
      if (event.shiftKey && (event.key === "-" || event.key === "_" || event.code === "NumpadSubtract")) {
        event.preventDefault();
        scaleSelectionBy(0.9);
        return;
      }

      if (
        event.shiftKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        event.code === "KeyP"
      ) {
        event.preventDefault();
        activateTool("polygon");
        return;
      }

      if (
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !event.shiftKey
      ) {
        const toolByCode: Record<string, Tool> = {
          KeyV: "select",
          KeyP: "line",
          KeyR: "square",
          KeyT: "triangle",
          KeyN: "add-node",
          KeyD: "door",
        };
        const shortcutTool = toolByCode[event.code];
        if (shortcutTool) {
          event.preventDefault();
          activateTool(shortcutTool);
          return;
        }
        if (event.code === "KeyU") {
          event.preventDefault();
          handleUnionSelected();
          return;
        }
      }

      if (event.key === "Escape") {
        marqueeActiveRef.current = false;
        marqueeStartRef.current = null;
        marqueeRectRef.current = null;
        setMarquee(null);
        setDraftPoints([]);
        setCursorPos(null);
        setPresetPreview(null);
        setDoorPreview(null);
        setDoorMessage(null);
        colorEditRef.current = null;
        changeTool("select");
        return;
      }

      if (
        (event.key === "Delete" || event.key === "Backspace") &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        selectedIdsRef.current.length > 0
      ) {
        event.preventDefault();
        handleDeleteSelected();
        return;
      }

      if (
        event.key === "Enter" &&
        tool === "polygon" &&
        draftPoints.length >= 6
      ) {
        finishPolygon(draftPoints);
        return;
      }

      if (
        selectedIdsRef.current.length > 0 &&
        (event.key === "[" || event.key === "]")
      ) {
        event.preventDefault();
        rotateSelectedBy(event.key === "]" ? ROTATION_STEP : -ROTATION_STEP);
      }
      if (
        (event.key === "s" || event.key === "S") &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        event.preventDefault();
        toggleSnap();
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code === "KeyH") {
        panModeRef.current = false;
        setPanMode(false);
      }
    };

    const handleBlur = () => {
      panModeRef.current = false;
      setPanMode(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, [tool, draftPoints, finishPolygon, handleDeleteSelected, rotateSelectedBy, toggleSnap, cloudBusy, undo, redo, infoDialogOpen, areaPanelOpen, labelEditor, copySelection, pasteClipboard, scaleSelectionBy, changeTool, activateTool, handleUnionSelected, handleExport]);

  const selectedId = selectedIds.length === 1 ? selectedIds[0] : null;
  const selectedShapes = shapes.filter((shape) =>
    selectedIds.includes(shape.id)
  );
  const selectedShape =
    selectedId === null ? null : selectedShapes[0] ?? null;
  const selectedColor =
    selectedShapes.length > 0
      ? getShapeColor(selectedShapes[0])
      : fillColor;
  const previewShape = doorPreview
    ? shapes.find((shape) => shape.id === doorPreview.shapeId) ?? null
    : null;
  const previewDoor: Door | null = doorPreview
    ? { id: "door-preview", ...doorPreview.target, swing: 1 }
    : null;
  const previewStatus = doorPreview?.status;
  const doorHint =
    previewStatus && previewStatus !== "valid"
      ? DOOR_STATUS_HINTS[previewStatus]
      : null;
  const selectedPoints = selectedShapes.flatMap((shape) => shape.points);
  const selectionBounds = selectedShapes.length > 0
    ? getCombinedBounds(selectedShapes.map((shape) => shape.points))
    : null;
  const groupBounds = selectedShapes.length > 1 ? selectionBounds : null;
  const rotateCenter =
    selectedPoints.length > 0 ? getCentroid(selectedPoints) : null;
  const rotateRotation =
    selectedIds.length === 1
      ? selectedShape?.rotation ?? 0
      : selectionRotation;
  const rotateHandle = rotateCenter
    ? getRotationHandlePosition(selectedPoints, rotateRotation)
    : null;
  const currentWidth =
    selectionBounds === null
      ? null
      : selectionBounds.maxX - selectionBounds.minX;
  const currentHeight =
    selectionBounds === null
      ? null
      : selectionBounds.maxY - selectionBounds.minY;

  const sizeKey = `${selectedIds.join(",")}:${currentWidth ?? ""}:${currentHeight ?? ""}`;
  const currentSizeDraft: SelectionSizeDraft = {
    width: currentWidth === null ? "" : String(Math.round(currentWidth)),
    height: currentHeight === null ? "" : String(Math.round(currentHeight)),
  };
  const effectiveSizeDraft =
    sizeDraft.key === sizeKey ? sizeDraft : currentSizeDraft;
  const updateSizeDraft = useCallback(
    (draft: SelectionSizeDraft) => setSizeDraft({ ...draft, key: sizeKey }),
    [sizeKey]
  );

  const applySize = useCallback(
    (draft: SelectionSizeDraft): boolean => {
      const selected = shapesRef.current.filter((shape) =>
        selectedIdsRef.current.includes(shape.id)
      );
      const result = resizeShapesToSize(
        selected,
        Number(draft.width),
        Number(draft.height),
        mapRect
      );
      if (!result.ok) {
        setSizeMessage(failure(resizeRejectionMessage(result.reason)));
        return false;
      }

      const resizedById = new Map(result.shapes.map((shape) => [shape.id, shape]));
      const next = shapesRef.current.map(
        (shape) => resizedById.get(shape.id) ?? shape
      );
      recordUndo();
      cacheBeforeArea(next);
      shapesRef.current = next;
      setShapes(next);
      setSizeMessage(
        success(
          `Tamaño aplicado: ${Math.round(Number(draft.width))} × ${Math.round(Number(draft.height))} px.`
        )
      );
      return true;
    },
    [cacheBeforeArea, mapRect, recordUndo]
  );

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-sage text-deep py-2">
      <nav aria-label="Navegación del editor">
        <Link
          href="/panel"
          className="fixed left-4 top-4 z-10 inline-flex min-h-11 items-center rounded-lg border border-forest bg-sage px-4 py-2 text-sm font-medium text-deep transition-colors hover:bg-mint motion-reduce:transition-none"
        >
          ← Volver al panel
        </Link>
      </nav>
      <h1 className="mb-4 mt-16 text-3xl font-medium tracking-tight sm:mt-4 sm:text-4xl">Editor de mapas</h1>
      
      <MapControls owner={owner} shapes={shapes} replace={replaceShapes} lock={setCloudBusy} background={setBackgroundSrc} size={mapSize} onSize={setMapSize} registerSave={registerSave} />

      <div inert={cloudBusy} aria-busy={cloudBusy} className="flex w-full max-w-full flex-wrap items-start justify-center gap-4 px-4">

      {/* Documentación y atajos */}
      {/* el contenedor da el fondo sólido: el botón secundario de la biblioteca es transparente */}
      <span className="fixed right-4 top-4 z-20 rounded-md bg-sage shadow-md">
        <Button type="button" variant="secondary" aria-expanded={Atajosvisible} onClick={() => setAtajosvisible(!Atajosvisible)}>
          <span className="hidden sm:inline">{Atajosvisible ? "Cerrar documentación" : "Documentación y atajos"}</span>
          <span className="sm:hidden">{Atajosvisible ? "Cerrar atajos" : "Atajos"}</span>
          <FaSheetPlastic aria-hidden="true" />
        </Button>
      </span>
      

      <AnimatePresence initial={false}>
        {Atajosvisible && (
          <motion.div
            key="atajos-panel"
            initial={reducedMotion ? false : { opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: reducedMotion ? 0 : 0.18, ease: "easeOut" }}
            className="fixed right-4 top-16 z-10 w-72 max-h-[45vh] overflow-y-auto scrollbar-scre rounded-xl border border-forest bg-sage/95 p-4 text-deep shadow-xl backdrop-blur-md"
          >
            <h2 className="mb-3 border-b border-forest/30 pb-2 text-base font-bold">
              Documentación
            </h2>

            <h3 className="mb-2 text-sm font-semibold">
              Atajos de teclado
            </h3>

            <p className="whitespace-pre-line text-sm leading-relaxed text-deep/80">
              {Atajos}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

        <div className="relative flex max-w-full flex-col overflow-auto">
    
      
          <Stage
            ref={stageRef}
            width={mapSize.width}
            height={mapSize.height}
            draggable={tool === "select" && panMode}
            onWheel={handleWheel}
            onContextMenu={(event) => event.evt.preventDefault()}
            onClick={handleStageClick}
            onDblClick={handleStageDblClick}
            onMouseMove={handleStageMouseMove}
            onMouseDown={handleStageMouseDown}
            onMouseUp={handleStageMouseUp}
            onMouseLeave={() => {
              setCursorPos(null);
              setDoorPreview(null);
            }}
            onDragStart={(e) => {
              if (e.target !== e.target.getStage()) return;
              const container = e.target.getStage()?.container();
              if (container) container.style.cursor = "grabbing";
            }}
            onDragEnd={(e) => {
              if (e.target !== e.target.getStage()) return;
              const container = e.target.getStage()?.container();
              if (container) {
                container.style.cursor = panModeRef.current ? "grab" : "default";
              }
            }}
          >
            <Layer listening={false}>
              {backgroundSrc && backgroundImage && <KonvaImage image={backgroundImage} width={mapSize.width} height={mapSize.height} />}
            </Layer>
            <Layer
              ref={gridLayerRef}
              listening={false}
              visible={snapEnabled}
            >
              <KonvaShape
                sceneFunc={(context, shape) => {
                  const stage = shape.getStage();
                  if (!stage) return;

                  const scale = stage.scaleX();
                  const lines = getGridLines({
                    x: stage.x(),
                    y: stage.y(),
                    scale,
                    width: stage.width(),
                    height: stage.height(),
                  });

                  context.save();
                  context.beginPath();

                  for (const x of lines.vertical) {
                    context.moveTo(x, lines.top);
                    context.lineTo(x, lines.bottom);
                  }

                  for (const y of lines.horizontal) {
                    context.moveTo(lines.left, y);
                    context.lineTo(lines.right, y);
                  }

                  context.setAttr(
                    "strokeStyle",
                    "rgba(104, 143, 125, 0.35)"
                  );
                  context.setAttr("lineWidth", 1 / scale);
                  context.stroke();
                  context.restore();
                }}
              />
            </Layer>

            <Layer>
              {shapes.map((shape) => {
                const isSelected = selectedIds.includes(shape.id);
                const isHovered = shape.id === hoveredId;
                const isLine = shape.kind === "line";
                const strokeColor =
                  !isLine && isSelected
                    ? MAP_PALETTE.deep
                    : !isLine && isHovered
                      ? MAP_PALETTE.green
                      : isLine
                        ? getShapeColor(shape)
                        : undefined;
                const strokeWidth = isLine
                  ? isSelected
                    ? 6
                    : 4
                  : isSelected
                    ? 3
                    : isHovered
                      ? 2
                      : 0;
                return (
                  <Fragment key={shape.id}>
                    <Line
                      points={shape.points}
                      closed={shape.kind !== "line"}
                      fill={
                        shape.kind === "line" ? undefined : getShapeColor(shape)
                      }
                      stroke={strokeColor}
                      strokeWidth={strokeWidth}
                      hitStrokeWidth={20}
                      shadowColor={isSelected ? MAP_PALETTE.deep : undefined}
                      shadowBlur={isSelected ? 8 : 0}
                      listening={tool === "select" && !panMode}
                      draggable={tool === "select" && !panMode}
                      onMouseEnter={(e) => {
                        if (panModeRef.current || rightPanRef.current) return;
                        setHoveredId(shape.id);
                        const container = e.target.getStage()?.container();
                        if (container) container.style.cursor = "move";
                      }}
                      onMouseLeave={(e) => {
                        if (rightPanRef.current) return;
                        setHoveredId(null);
                        const container = e.target.getStage()?.container();
                        if (container) {
                          container.style.cursor = panModeRef.current
                            ? "grab"
                            : "default";
                        }
                      }}
                      onMouseDown={(e) => handleShapeMouseDown(shape, e)}
                      onDragStart={() => handleShapeDragStart(shape)}
                      onDragMove={(e) => handleShapeDragMove(shape.id, e)}
                      onDragEnd={handleShapeDragEnd}
                    />
                    {shape.doors?.map((door) => {
                      const doorKey = `${shape.id}-${door.id}`;

                      return (
                        <Group
                          key={doorKey}
                          listening={(tool === "select" || tool === "door") && !panMode}
                          onMouseDown={(event) => {
                            if (event.evt.button !== 0 || panModeRef.current) return;
                            if (event.evt.altKey) {
                              event.cancelBubble = true;
                              event.evt.preventDefault();
                              removeDoor(shape.id, door.id);
                              updateDoorPreview(getRawMapPoint());
                              return;
                            }
                            if (tool === "door") return;
                            event.cancelBubble = true;
                            applySelection([shape.id]);
                          }}
                          onMouseEnter={(event) => {
                            if (panModeRef.current || rightPanRef.current) return;
                            setHoveredDoorKey(doorKey);
                            const container = event.target.getStage()?.container();
                            if (container) {
                              container.style.cursor = event.evt.altKey
                                ? "not-allowed"
                                : "pointer";
                            }
                          }}
                          onMouseLeave={(event) => {
                            if (rightPanRef.current) return;
                            setHoveredDoorKey(null);
                            const container = event.target.getStage()?.container();
                            if (container) {
                              container.style.cursor = panModeRef.current ? "grab" : "default";
                            }
                          }}
                          onDblClick={(event) => {
                            event.cancelBubble = true;
                            toggleDoorSwing(shape.id, door.id);
                          }}
                          onDblTap={(event) => {
                            event.cancelBubble = true;
                            toggleDoorSwing(shape.id, door.id);
                          }}
                          onContextMenu={(event) => {
                            event.evt.preventDefault();
                            event.cancelBubble = true;
                            if (rightPanMovedRef.current) return;
                            removeDoor(shape.id, door.id);
                            updateDoorPreview(getRawMapPoint());
                          }}
                        >
                          <DoorGlyph
                            points={shape.points}
                            door={door}
                            emphasized={hoveredDoorKey === doorKey}
                          />
                        </Group>
                      );
                    })}
                  </Fragment>
                );
              })}

              {groupBounds && (
                <Rect
                  x={groupBounds.minX}
                  y={groupBounds.minY}
                  width={groupBounds.maxX - groupBounds.minX}
                  height={groupBounds.maxY - groupBounds.minY}
                  stroke="#688F7D"
                  strokeWidth={2}
                  dash={[6, 4]}
                  strokeScaleEnabled={false}
                  listening={false}
                />
              )}

              {tool === "select" && selectedShapes.length === 1 && selectionBounds && (
                <Rect
                  x={selectionBounds.minX}
                  y={selectionBounds.minY}
                  width={selectionBounds.maxX - selectionBounds.minX}
                  height={selectionBounds.maxY - selectionBounds.minY}
                  stroke="#688F7D"
                  strokeWidth={1.5}
                  dash={[6, 4]}
                  strokeScaleEnabled={false}
                  listening={false}
                />
              )}

              {tool === "select" && selectionBounds && !panMode && SCALE_HANDLES.map((handle) => {
                const p = getScaleHandlePoint(selectionBounds, handle);
                return (
                  <Rect
                    key={`scale-${handle}`}
                    x={p.x - 6}
                    y={p.y - 6}
                    width={12}
                    height={12}
                    fill={MAP_PALETTE.mint}
                    stroke={MAP_PALETTE.deep}
                    strokeWidth={2}
                    draggable
                    dragOnTop
                    onMouseEnter={(e) => {
                      const c = e.target.getStage()?.container();
                      if (c) c.style.cursor = `${handle}-resize`;
                    }}
                    onMouseLeave={(e) => {
                      const c = e.target.getStage()?.container();
                      if (c) c.style.cursor = "default";
                    }}
                    onDragStart={(e) => {
                      e.cancelBubble = true;
                      handleScaleDragStart(handle, e);
                    }}
                    onDragMove={(e) => {
                      e.cancelBubble = true;
                      handleScaleDragMove(handle, e);
                    }}
                    onDragEnd={(e) => {
                      e.cancelBubble = true;
                      handleScaleDragEnd();
                      const sb = selectionBounds;
                      if (sb) {
                        const np = getScaleHandlePoint(sb, handle);
                        e.target.position({ x: np.x - 6, y: np.y - 6 });
                      }
                    }}
                  />
                );
              })}

              {marquee && (
                <Rect
                  x={marquee.x}
                  y={marquee.y}
                  width={marquee.width}
                  height={marquee.height}
                  fill="rgba(164, 244, 207, 0.25)"
                  stroke="#315C48"
                  strokeWidth={1.5}
                  dash={[5, 5]}
                  strokeScaleEnabled={false}
                  listening={false}
                />
              )}

              {guides.map((guide, index) => (
                <Line
                  key={`guide-${guide.orientation}-${index}`}
                  points={
                    guide.orientation === "v"
                      ? [
                          guide.position,
                          -GUIDE_EXTENT,
                          guide.position,
                          GUIDE_EXTENT,
                        ]
                      : [
                          -GUIDE_EXTENT,
                          guide.position,
                          GUIDE_EXTENT,
                          guide.position,
                        ]
                  }
                  stroke="#688f7d"
                  strokeWidth={1.5}
                  dash={[6, 6]}
                  listening={false}
                />
              ))}

              {(tool === "square" || tool === "triangle") &&
                presetPreview && (
                  <Line
                    points={presetPreview}
                    closed
                    fill={fillColor}
                    opacity={0.35}
                    stroke={MAP_PALETTE.deep}
                    strokeWidth={2}
                    dash={[6, 4]}
                    listening={false}
                  />
                )}

              {tool !== "select" && draftPoints.length > 0 && cursorPos && (
                <Line
                  points={[
                    ...draftPoints,
                    cursorPos.x,
                    cursorPos.y,
                  ]}
                  stroke={MAP_PALETTE.deep}
                  strokeWidth={2}
                  dash={[8, 6]}
                  listening={false}
                />
              )}

              {tool === "add-node" && nodePreview && (
                <Circle
                  x={nodePreview.x}
                  y={nodePreview.y}
                  radius={7}
                  fill={MAP_PALETTE.mint}
                  stroke={MAP_PALETTE.deep}
                  strokeWidth={2}
                  listening={false}
                />
              )}

              {tool === "door" && previewShape && previewDoor && (
                <DoorGlyph
                  points={previewShape.points}
                  door={previewDoor}
                  ghost
                  invalid={doorPreview?.status !== "valid"}
                />
              )}

              {tool !== "select" &&
                Array.from(
                  { length: draftPoints.length / 2 },
                  (_, index) => (
                    <Circle
                      key={`draft-${index}`}
                      x={draftPoints[index * 2]}
                      y={draftPoints[index * 2 + 1]}
                      radius={5}
                      fill={MAP_PALETTE.deep}
                      listening={false}
                    />
                  )
                )}

              {tool === "select" &&
                shapes
                  .filter((shape) => shape.id === selectedId)
                  .flatMap((shape) =>
                    Array.from(
                      { length: shape.points.length / 2 },
                      (_, anchor) => (
                        <Circle
                          key={`${shape.id}-${anchor}`}
                          x={shape.points[anchor * 2]}
                          y={shape.points[anchor * 2 + 1]}
                          radius={8}
                          fill={MAP_PALETTE.mint}
                          stroke={MAP_PALETTE.deep}
                          strokeWidth={2}
                          listening={!panMode}
                          draggable={!panMode}
                          onDragStart={() =>
                            handleVertexDragStart(shape.id, anchor)
                          }
                          onDragMove={(e) =>
                            handleVertexDrag(shape.id, anchor, e)
                          }
                          onDragEnd={handleVertexDragEnd}
                          onMouseEnter={(e) => {
                            if (panModeRef.current || rightPanRef.current) return;
                            const container =
                              e.target.getStage()?.container();
                            if (container) container.style.cursor = "move";
                          }}
                          onMouseLeave={(e) => {
                            if (rightPanRef.current) return;
                            const container =
                              e.target.getStage()?.container();
                            if (container) {
                              container.style.cursor = panModeRef.current
                                ? "grab"
                                : "default";
                            }
                          }}
                        />
                      )
                    )
                  )}

              {tool === "select" &&
                selectedShapes.length > 0 &&
                rotateCenter &&
                rotateHandle && (
                  <>
                    <Line
                      points={[
                        rotateCenter.x,
                        rotateCenter.y,
                        rotateHandle.x,
                        rotateHandle.y,
                      ]}
                      stroke={MAP_PALETTE.forest}
                      strokeWidth={1.5}
                      dash={[4, 4]}
                      opacity={0.6}
                      listening={false}
                    />
                    <Circle
                      x={rotateHandle.x}
                      y={rotateHandle.y}
                      radius={9}
                      fill={MAP_PALETTE.mint}
                      stroke={MAP_PALETTE.deep}
                      strokeWidth={2}
                      listening={!panMode}
                      draggable={!panMode}
                      onMouseEnter={(e) => {
                        if (panModeRef.current || rightPanRef.current) return;
                        const container = e.target.getStage()?.container();
                        if (container) container.style.cursor = "grab";
                      }}
                      onMouseLeave={(e) => {
                        if (rightPanRef.current) return;
                        const container = e.target.getStage()?.container();
                        if (container) {
                          container.style.cursor = panModeRef.current
                            ? "grab"
                            : "default";
                        }
                      }}
                      onDragStart={handleRotateStart}
                      onDragMove={handleRotateMove}
                      onDragEnd={handleRotateEnd}
                    />
                  </>
                )}
            </Layer>

            <Layer listening={tool === "select" && !panMode}>
              {shapes.map((shape) => {
                if (!shape.name || labelEditor?.shapeId === shape.id) {
                  return null;
                }

                const layout = getLabelLayout(shape, mapRect);
                if (!layout.visible || !layout.text) return null;

                return (
                  <Group
                    key={`label-${shape.id}`}
                    x={layout.x}
                    y={layout.y}
                    onMouseDown={(event) => {
                      if (event.evt.button !== 0 || panModeRef.current) return;
                      event.cancelBubble = true;
                      applySelection([shape.id]);
                    }}
                    onMouseEnter={(event) => {
                      if (panModeRef.current || rightPanRef.current) return;
                      const container = event.target.getStage()?.container();
                      if (container) container.style.cursor = "text";
                    }}
                    onMouseLeave={(event) => {
                      if (rightPanRef.current) return;
                      const container = event.target.getStage()?.container();
                      if (container) {
                        container.style.cursor = panModeRef.current
                          ? "grab"
                          : "default";
                      }
                    }}
                    onDblClick={(event) => {
                      event.cancelBubble = true;
                      startLabelEditor(shape, event);
                    }}
                    onDblTap={(event) => {
                      event.cancelBubble = true;
                      startLabelEditor(shape, event);
                    }}
                  >
                    <Rect
                      width={layout.width}
                      height={layout.height}
                      fill={LABEL_STYLE.fill}
                      stroke={LABEL_STYLE.stroke}
                      strokeWidth={LABEL_STYLE.strokeWidth}
                      cornerRadius={LABEL_STYLE.radius}
                    />
                    <Text
                      width={layout.width}
                      height={layout.height}
                      text={layout.text}
                      fontSize={layout.fontSize}
                      fontStyle="bold"
                      fill={LABEL_STYLE.text}
                      align="center"
                      verticalAlign="middle"
                      padding={0}
                      wrap={layout.maxLines > 1 ? "word" : "none"}
                      lineHeight={LABEL_STYLE.lineHeight}
                      listening={false}
                    />
                  </Group>
                );
              })}
            </Layer>

            <Layer listening={false}>
              <Rect
                x={0}
                y={0}
                width={mapSize.width}
                height={mapSize.height}
                stroke={MAP_PALETTE.forest}
                strokeWidth={4}
              />
              <Group
                x={Math.max(
                  4,
                  mapSize.width - COMPASS_STYLE.size - 20
                )}
                y={Math.max(
                  4,
                  mapSize.height - COMPASS_STYLE.size - 20
                )}
                listening={false}
              >
                <CompassRoseKonva />
              </Group>
            </Layer>
          </Stage>

          {labelEditor && (
            <input
              ref={labelInputRef}
              maxLength={AREA_NAME_MAX_LENGTH}
              value={labelEditor.value}
              aria-label="Editar nombre del área"
              onChange={(event) =>
                setLabelEditor((current) =>
                  current ? { ...current, value: event.target.value } : current
                )
              }
              onFocus={(event) => event.currentTarget.select()}
              onBlur={commitLabelEditor}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commitLabelEditor();
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  cancelLabelEditor();
                }
              }}
              className="absolute z-20 min-h-11 rounded-md border-2 border-forest bg-mint px-2 text-center text-sm font-semibold text-deep shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-deep"
              style={{
                left: labelEditor.left,
                top: labelEditor.top,
                width: labelEditor.width,
              }}
            />
          )}

          {tool !== "select" && (
            <p className="mt-2 max-w-[800px] text-sm text-zinc-600">
              {tool === "polygon"
                ? "Clic para añadir puntos · doble clic o Enter para cerrar · Esc para cancelar"
                : tool === "line"
                  ? draftPoints.length === 0
                    ? "Haz clic para fijar el inicio de la línea · Esc para cancelar"
                    : "Haz clic para fijar el final de la línea · Esc para cancelar"
                  : tool === "door"
                    ? "Haz clic dentro de una figura cerrada o junto a su borde para colocar la puerta · Alt+clic sobre una puerta la elimina · Esc para salir"
                    : tool === "add-node"
                      ? "Haz clic sobre una arista para insertar un nodo · Esc para salir"
                      : `Haz clic en el mapa para colocar el ${
                          tool === "square" ? "cuadrado" : "triángulo"
                        } · Esc para cancelar`}
            </p>
          )}

          {tool === "door" && doorHint && (
            <p
              role="status"
              className="mt-1 flex max-w-[800px] items-center gap-2 rounded-lg border border-error-border bg-error-surface px-3 py-1 text-sm text-error-text"
            >
              <span aria-hidden="true">!</span>
              {doorHint}
            </p>
          )}

          {tool === "door" && (
            <StatusMessage
              message={doorMessage}
              className="mt-2 max-w-[800px]"
            />
          )}

          <StatusMessage
            message={unionMessage}
            className="mt-2 max-w-[800px]"
          />

          <SelectionSizeControl
            currentWidth={currentWidth}
            currentHeight={currentHeight}
            draft={effectiveSizeDraft}
            disabled={selectedShapes.length === 0}
            onDraftChange={updateSizeDraft}
            onSubmit={applySize}
          />

          <StatusMessage
            message={sizeMessage}
            className="mt-2 max-w-[800px]"
          />

          {tool === "select" && (
            <p className="mt-2 max-w-[800px] text-sm text-zinc-600">
              {selectedIds.length > 1
                    ? `${selectedIds.length} figuras seleccionadas · arrastra para mover el grupo · U para unir · Alt para giro libre · Supr para borrar · Clic derecho+arrastrar para mover el mapa`
                : selectedIds.length === 1
                  ? "Arrastra el tirador superior para girar · Alt para giro libre · [ ] pasos de 15° · Shift/Ctrl+clic para multiselección · Doble clic en una puerta cambia su sentido · Alt+clic en una puerta la elimina · Clic derecho+arrastrar para mover el mapa"
                  : "Arrastra en el vacío para seleccionar varias figuras · Shift/Ctrl+clic para sumar · Clic derecho+arrastrar para mover el mapa · Rueda para zoom"}
            </p>
          )}
        </div>

        {/* Excepción nativa: herramientas con solo icono, aria-pressed y tamaño compacto en una barra densa */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => activateTool("select")}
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
            onClick={() => activateTool("line")}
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
            onClick={() => activateTool("square")}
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
            onClick={() => activateTool("triangle")}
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
            onClick={() => activateTool("polygon")}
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
            onClick={() => activateTool("add-node")}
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
            onClick={() => activateTool("door")}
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
            onClick={handleUnionSelected}
            disabled={
              selectedShapes.length < 2 ||
              selectedShapes.some((shape) => shape.kind === "line")
            }
            className={`${toolButtonClass(false)} disabled:cursor-not-allowed disabled:opacity-40`}
            title="Union (U) · Unir dos o más figuras cerradas"
            aria-label="Unir figuras (Union, U)"
            aria-keyshortcuts="U"
          >
            <FaObjectGroup aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={openAreaInfo}
            disabled={selectedIds.length !== 1}
            className={`${toolButtonClass(false)} disabled:cursor-not-allowed disabled:opacity-40`}
            title="Editar el nombre del área seleccionada"
            aria-label="Información del área seleccionada"
          >
            <FaCircleInfo aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setAreaPanelOpen(true)}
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
            onClick={() => toggleSnap()}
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
              selectedIds.length > 0
                ? "Cambia el color de la selección; sin selección define el color de las figuras nuevas"
                : "Color de relleno de las figuras nuevas y de trazo de las líneas"
            }
          >
            <span>Color</span>
            <input
              type="color"
              value={selectedColor}
              onFocus={beginColorEdit}
              onPointerDown={beginColorEdit}
              onChange={(event) => applyColor(event.target.value)}
              onBlur={commitColorEdit}
              className="h-11 w-16 cursor-pointer rounded border border-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep"
            />
          </label>

          <button
            type="button"
            onClick={handleDeleteSelected}
            disabled={selectedIds.length === 0}
            className="h-16 w-16 rounded flex items-center justify-center text-2xl font-bold border-2 border-forest bg-transparent text-deep transition-colors enabled:hover:bg-deep enabled:hover:text-mint disabled:border-forest/40 disabled:text-deep/60 disabled:cursor-not-allowed motion-reduce:transition-none"
            title="Delete (Delete/Backspace) · Borrar figuras seleccionadas"
            aria-label="Borrar figuras seleccionadas (Delete)"
            aria-keyshortcuts="Delete Backspace"
          >
            <FaTrash aria-hidden="true" />
          </button>
        </div>
      </div>

      <Button
        type="button"
        variant="secondary"
        onClick={handleExport}
        className="mt-4"
        title="Export PNG (Ctrl+Shift+E) · Guardar PNG"
        aria-label="Guardar PNG (Export PNG, Ctrl+Shift+E)"
        aria-keyshortcuts="Control+Shift+E Meta+Shift+E"
      >
        Guardar PNG
      </Button>

      <dialog
        ref={infoDialogRef}
        aria-labelledby="area-name-title"
        onClose={closeAreaInfo}
        className="m-auto w-[min(92vw,460px)] rounded-2xl border border-forest bg-sage p-6 text-deep shadow-2xl backdrop:bg-deep/60"
      >
        <form noValidate onSubmit={handleAreaNameSubmit}>
          <p className="font-mono text-xs uppercase tracking-widest">
            Información del área
          </p>
          <h2 id="area-name-title" className="mt-2 text-2xl font-medium">
            Nombre visible
          </h2>
          <p className="mt-3 text-sm leading-6">
            Este nombre aparecerá sobre la figura. Para editar la descripción y
            las imágenes, abre el panel de áreas del editor.
          </p>

          <div className="mt-5">
            <Input
              label="Nombre del área"
              {...areaNameField}
              ref={(element) => {
                areaNameField.ref(element);
                areaNameInputRef.current = element;
              }}
              type="text"
              required
              maxLength={AREA_NAME_MAX_LENGTH}
              onChange={(event) => {
                areaNameField.onChange(event);
                if (areaNameError) areaNameForm.clearErrors("name");
              }}
              aria-invalid={Boolean(areaNameError)}
              aria-describedby={areaNameError ? areaNameErrorId : undefined}
              error={Boolean(areaNameError)}
              placeholder="Ej. Recepción"
            />
          </div>

          {areaNameError && (
            <p id={areaNameErrorId} role="alert" className="field-error">
              <span aria-hidden="true">!</span>
              {areaNameError.message}
            </p>
          )}

          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button type="button" variant="secondary" onClick={closeAreaInfo}>
              Cancelar
            </Button>
            <Button type="submit" onMouseDown={conservarFocoAlPulsar} variant="primary">
              Guardar
            </Button>
          </div>
        </form>
      </dialog>

      <AreaPanel
        open={areaPanelOpen}
        onClose={() => setAreaPanelOpen(false)}
        shapes={shapes}
      />
    </div>
  );
}

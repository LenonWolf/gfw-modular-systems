"use client";

import { useCallback, useMemo, useReducer, useRef } from "react";
import Link from "next/link";
import type Konva from "konva";
import { useReducedMotion } from "motion/react";
import { Button } from "@lenonwolf/scre-design-system";
import type { Rect as GeometryRect } from "@/lib/mapas/geometry";
import type { MapSize } from "@/lib/mapas/size";
import type { Tool } from "@/lib/mapas/types";
import AreaPanel from "./area-panel";
import MapControls from "./map-controls";
import type { SelectionSizeDraft } from "./selection-size-control";
import { getSelectionMetrics } from "./editor/map-editor-helpers";
import {
  INITIAL_MAP_EDITOR_STATE,
  mapEditorReducer,
} from "./editor/map-editor-reducer";
import {
  AreaNameDialog,
  MapStatusBar,
  ShortcutsPopover,
} from "./editor/map-overlays";
import { MapStage } from "./editor/map-stage";
import { MapToolbar } from "./editor/map-toolbar";
import { useMapHistory } from "./editor/use-map-history";
import { useMapShortcuts, type RightPanOrigin } from "./editor/use-map-shortcuts";
import { useShapeTransforms } from "./editor/use-shape-transforms";
import { useStageInteractions } from "./editor/use-stage-interactions";

export default function Mapa({ owner }: { owner: string }) {
  const reducedMotion = Boolean(useReducedMotion());
  const [state, dispatch] = useReducer(
    mapEditorReducer,
    INITIAL_MAP_EDITOR_STATE,
  );

  const stageRef = useRef<Konva.Stage | null>(null);
  const gridLayerRef = useRef<Konva.Layer | null>(null);
  const saveRef = useRef<() => void>(() => {});
  const selectedIdsRef = useRef<number[]>([]);
  const panModeRef = useRef(false);
  const rightPanRef = useRef<RightPanOrigin | null>(null);
  const rightPanMovedRef = useRef(false);

  const mapRect = useMemo<GeometryRect>(
    () => ({ x: 0, y: 0, width: state.mapSize.width, height: state.mapSize.height }),
    [state.mapSize.height, state.mapSize.width],
  );

  const applySelection = useCallback((ids: number[]) => {
    const next = Array.from(new Set(ids));
    selectedIdsRef.current = next;
    dispatch({ type: "select", ids: next });
  }, []);

  const activateTool = useCallback((tool: Tool) => {
    dispatch({ type: "changeTool", tool, clearDraft: true });
  }, []);

  const registerSave = useCallback((save: () => void) => {
    saveRef.current = save;
  }, []);

  const setCloudBusy = useCallback(
    (busy: boolean) => dispatch({ type: "setCloudBusy", busy }),
    [],
  );
  const setBackgroundSrc = useCallback(
    (src: string | null) => dispatch({ type: "setBackgroundSrc", src }),
    [],
  );
  const setMapSize = useCallback(
    (size: MapSize) => dispatch({ type: "setMapSize", size }),
    [],
  );

  const history = useMapHistory({ selectedIdsRef, dispatch });

  const transforms = useShapeTransforms({
    stageRef,
    shapesRef: history.shapesRef,
    selectedIdsRef,
    nextIdRef: history.nextIdRef,
    mapRect,
    snapEnabled: state.snapEnabled,
    selectionRotation: state.selectionRotation,
    setShapes: history.setShapes,
    dispatch,
    applySelection,
    captureSnapshot: history.captureSnapshot,
    pushUndoSnapshot: history.pushUndoSnapshot,
    recordUndo: history.recordUndo,
    cacheBeforeArea: history.cacheBeforeArea,
  });

  const interactions = useStageInteractions({
    stageRef,
    gridLayerRef,
    shapesRef: history.shapesRef,
    selectedIdsRef,
    nextIdRef: history.nextIdRef,
    panModeRef,
    tool: state.tool,
    draftPoints: state.draftPoints,
    fillColor: state.fillColor,
    snapEnabled: state.snapEnabled,
    mapRect,
    labelEditor: state.labelEditor,
    setShapes: history.setShapes,
    dispatch,
    applySelection,
    recordUndo: history.recordUndo,
    cacheBeforeArea: history.cacheBeforeArea,
  });

  useMapShortcuts({
    stageRef,
    saveRef,
    selectedIdsRef,
    panModeRef,
    rightPanRef,
    rightPanMovedRef,
    state,
    dispatch,
    activateTool,
    finishPolygon: interactions.finishPolygon,
    handleDeleteSelected: transforms.handleDeleteSelected,
    handleUnionSelected: transforms.handleUnionSelected,
    rotateSelectedBy: transforms.rotateSelectedBy,
    copySelection: transforms.copySelection,
    pasteClipboard: transforms.pasteClipboard,
    scaleSelectionBy: transforms.scaleSelectionBy,
    undo: history.undo,
    redo: history.redo,
    handleExport: interactions.handleExport,
    clearMarquee: interactions.clearMarquee,
    clearColorEdit: transforms.clearColorEdit,
  });

  const selection = getSelectionMetrics(history.shapes, state);
  const updateSizeDraft = useCallback(
    (draft: SelectionSizeDraft) =>
      dispatch({ type: "setSizeDraft", draft: { ...draft, key: selection.sizeKey } }),
    [selection.sizeKey],
  );
  const areaDialogShape =
    state.areaDialogShapeId !== null
      ? (history.shapes.find((item) => item.id === state.areaDialogShapeId) ?? null)
      : null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-sage py-2 text-deep">
      <nav aria-label="Navegación del editor">
        <Link
          href="/panel"
          className="fixed left-4 top-4 z-10 inline-flex min-h-11 items-center rounded-lg border border-forest bg-sage px-4 py-2 text-sm font-medium text-deep transition-colors hover:bg-mint motion-reduce:transition-none"
        >
          ← Volver al panel
        </Link>
      </nav>
      <h1 className="mb-4 mt-16 text-3xl font-medium tracking-tight sm:mt-4 sm:text-4xl">
        Editor de mapas
      </h1>

      <MapControls
        owner={owner}
        shapes={history.shapes}
        replace={history.replaceShapes}
        lock={setCloudBusy}
        background={setBackgroundSrc}
        size={state.mapSize}
        onSize={setMapSize}
        registerSave={registerSave}
      />

      <div
        inert={state.cloudBusy}
        aria-busy={state.cloudBusy}
        className="flex w-full max-w-full flex-wrap items-start justify-center gap-4 px-4"
      >
        <ShortcutsPopover
          open={state.shortcutsOpen}
          reducedMotion={reducedMotion}
          onToggle={() => dispatch({ type: "toggleShortcuts" })}
        />

        <div className="relative flex max-w-full flex-col overflow-auto">
          <MapStage
            stageRef={stageRef}
            gridLayerRef={gridLayerRef}
            panModeRef={panModeRef}
            rightPanRef={rightPanRef}
            rightPanMovedRef={rightPanMovedRef}
            shapes={history.shapes}
            mapRect={mapRect}
            state={state}
            selection={selection}
            dispatch={dispatch}
            onSelectShape={applySelection}
            transforms={transforms}
            interactions={interactions}
          />

          <MapStatusBar
            tool={state.tool}
            draftLength={state.draftPoints.length}
            doorPreviewStatus={state.doorPreview?.status}
            doorMessage={state.messages.door}
            unionMessage={state.messages.union}
            sizeMessage={state.messages.size}
            currentWidth={selection.currentWidth}
            currentHeight={selection.currentHeight}
            sizeDraft={selection.effectiveSizeDraft}
            selectedCount={selection.selectedShapes.length}
            onSizeDraftChange={updateSizeDraft}
            onApplySize={transforms.applySize}
          />
        </div>

        <MapToolbar
          tool={state.tool}
          selectedCount={state.selectedIds.length}
          canUnion={selection.canUnion}
          areaPanelOpen={state.areaPanelOpen}
          snapEnabled={state.snapEnabled}
          selectedColor={selection.selectedColor}
          onActivateTool={activateTool}
          onUnion={transforms.handleUnionSelected}
          onOpenAreaInfo={interactions.openAreaInfo}
          onOpenAreaPanel={() => dispatch({ type: "setAreaPanelOpen", open: true })}
          onToggleSnap={() => dispatch({ type: "toggleSnap" })}
          onBeginColorEdit={transforms.beginColorEdit}
          onApplyColor={transforms.applyColor}
          onCommitColorEdit={transforms.commitColorEdit}
          onDeleteSelected={transforms.handleDeleteSelected}
        />
      </div>

      <Button
        type="button"
        variant="secondary"
        onClick={interactions.handleExport}
        className="mt-4"
        title="Export PNG (Ctrl+Shift+E) · Guardar PNG"
        aria-label="Guardar PNG (Export PNG, Ctrl+Shift+E)"
        aria-keyshortcuts="Control+Shift+E Meta+Shift+E"
      >
        Guardar PNG
      </Button>

      <AreaNameDialog
        open={state.areaDialogShapeId !== null}
        initialName={areaDialogShape?.name ?? ""}
        onClose={() => dispatch({ type: "setAreaDialogShapeId", shapeId: null })}
        onSubmitName={(name) =>
          state.areaDialogShapeId !== null
            ? interactions.applyAreaName(state.areaDialogShapeId, name)
            : {
                ok: false,
                error:
                  "La figura ya no existe en el mapa. Cierra este diálogo y selecciona otra.",
              }
        }
      />

      <AreaPanel
        open={state.areaPanelOpen}
        onClose={() => dispatch({ type: "setAreaPanelOpen", open: false })}
        shapes={history.shapes}
      />
    </div>
  );
}
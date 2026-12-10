"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, Input } from "@lenonwolf/scre-design-system";
import {
  DEFAULT_MAP_SIZE,
  MAP_SIZE_MAX,
  MAP_SIZE_MIN,
  MAP_SIZE_PRESETS,
  findMapSizePreset,
  isValidMapSize,
  normalizeMapSize,
  type MapSize,
} from "@/lib/mapas/size";
import { cacheWorkspace, cachedWorkspace, type Workspace } from "@/lib/mapas/cloud";
import { esSesionExpirada } from "@/lib/client/http";
import { useMapList, useMapMutations, type OperacionMapa } from "@/hooks/use-map-mutations";
import { pointsWithinRect } from "@/lib/mapas/geometry";
import { failure, messageFor, progress, success, type MessageContext, type UserMessage } from "@/lib/client/user-messages";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { Shape } from "@/lib/mapas/types";

const OPERACIONES: Record<OperacionMapa, { context: MessageContext; pending: string }> = {
  save: { context: "map-save", pending: "Guardando el mapa…" },
  open: { context: "map-load", pending: "Abriendo el mapa…" },
  delete: { context: "map-delete", pending: "Eliminando el mapa…" },
  upload: { context: "map-image", pending: "Subiendo la imagen de fondo…" },
};

export default function MapControls({ owner, shapes, replace, lock, background, size, onSize, registerSave }: {
  owner: string;
  shapes: Shape[];
  replace: (shapes: Shape[]) => void;
  lock: (locked: boolean) => void;
  background: (src: string | null) => void;
  size: MapSize;
  onSize: (size: MapSize) => void;
  registerSave?: (save: () => void) => void;
}) {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [choice, setChoice] = useState("");
  // único estado de la inicialización: el error, si lo hubo (cargando = sin workspace ni error)
  const [initError, setInitError] = useState<unknown>(null);
  const [message, setMessage] = useState<UserMessage>(progress("Preparando el editor…"));
  const [confirming, setConfirming] = useState<"new" | "load" | "delete" | null>(null);
  const [lastOperation, setLastOperation] = useState<OperacionMapa | null>(null);
  const [customMode, setCustomMode] = useState(!findMapSizePreset(size.width, size.height));
  const [customDraft, setCustomDraft] = useState<{ width: string; height: string } | null>(null);
  const dirty = useRef(false);
  const lastShapes = useRef(shapes);
  const mounted = useRef(false);
  const initRun = useRef(0);
  const presetId = findMapSizePreset(size.width, size.height)?.id;
  const customWidth = customDraft?.width ?? String(size.width);
  const customHeight = customDraft?.height ?? String(size.height);
  const mapsQuery = useMapList(owner);
  const maps = mapsQuery.data?.pages.flat() ?? [];
  const listNeedsLogin = mapsQuery.isError && esSesionExpirada(mapsQuery.error);
  const listErrorMessage = mapsQuery.isError
    ? failure(
        listNeedsLogin
          ? "Tu sesión expiró. Inicia sesión de nuevo para cargar o guardar mapas."
          : "No se pudo cargar la lista de mapas guardados. Puedes seguir editando y guardar el mapa; recarga la página para ver la lista.",
      )
    : null;

  const apply = useCallback((next: Workspace) => {
    const normalizedSize = normalizeMapSize({ width: next.ancho, height: next.alto });
    const normalized: Workspace = { ...next, ancho: normalizedSize.width, alto: normalizedSize.height };
    cacheWorkspace(normalized);
    setWorkspace(normalized);
    replace(normalized.shapes);
    lastShapes.current = normalized.shapes;
    dirty.current = false;
    setCustomMode(!findMapSizePreset(normalizedSize.width, normalizedSize.height));
    setCustomDraft(null);
    onSize(normalizedSize);
  }, [replace, onSize]);

  const resetEditor = useCallback((owner: string) => {
    apply({ owner, nombre: "Mi mapa", ancho: DEFAULT_MAP_SIZE.width, alto: DEFAULT_MAP_SIZE.height, shapes: [] });
  }, [apply]);

  const mutations = useMapMutations({
    owner,
    efectos: {
      alIniciar: (operacion) => {
        setLastOperation(operacion);
        setMessage(progress(OPERACIONES[operacion].pending));
      },
      alFallar: (operacion, error) => setMessage(messageFor(error, OPERACIONES[operacion].context)),
      guardado: (saved) => {
        apply(saved);
        setMessage(success("Mapa guardado correctamente."));
      },
      abierto: (opened) => {
        apply(opened);
        setMessage(success("Mapa cargado correctamente."));
      },
      eliminado: (idMapa) => {
        setChoice("");
        if (workspace?.id === idMapa) {
          resetEditor(owner);
          setMessage(success("Mapa eliminado. Se creó un mapa nuevo sin guardar."));
        } else {
          setMessage(success("Mapa eliminado correctamente."));
        }
      },
      fondoSubido: (path) => {
        dirty.current = true;
        setWorkspace((current) => current && { ...current, imagenMapa: path });
        setMessage(success("Fondo preparado. Guarda el mapa para conservar el fondo."));
      },
    },
  });
  // estados derivados: nada de banderas manuales que puedan quedar desincronizadas
  const busy = mutations.pending;
  const loading = !workspace && !initError;
  const loadFailed = initError !== null;
  const failedMutation = lastOperation ? mutations[lastOperation] : null;
  const needsLogin = esSesionExpirada(failedMutation?.error);

  // el lienzo se bloquea mientras el editor se prepara o hay una operación en curso
  useEffect(() => { lock(loading || busy); }, [lock, loading, busy]);

  const initialize = async () => {
    const currentRun = ++initRun.current;
    const alive = () => mounted.current && initRun.current === currentRun;

    setInitError(null);
    setMessage(progress("Preparando el editor…"));
    if (!alive()) return;
    try {
      const cached = cachedWorkspace();
      if (cached?.owner === owner) apply(cached);
      else resetEditor(owner);
      setMessage(success("Listo. Pulsa Guardar mapa para conservar tus cambios."));
    } catch (e) {
      if (alive()) {
        setInitError(e);
        setMessage(messageFor(e, "session"));
      }
    }
  };

  const changeSize = (next: MapSize) => {
    if (!workspace) return false;
    if (!isValidMapSize(next)) {
      setMessage(failure(`El tamaño debe estar entre ${MAP_SIZE_MIN} y ${MAP_SIZE_MAX} px por lado.`));
      return false;
    }
    if (next.width === size.width && next.height === size.height) return true;
    const rect = { x: 0, y: 0, width: next.width, height: next.height };
    if (shapes.some((shape) => !pointsWithinRect(shape.points, rect))) {
      setMessage(failure("No se puede reducir el área: hay figuras fuera del nuevo tamaño. Muévelas o elimínalas primero."));
      return false;
    }
    dirty.current = true;
    setWorkspace({ ...workspace, ancho: next.width, alto: next.height });
    onSize(next);
    setMessage(success(`Tamaño del mapa: ${next.width} × ${next.height} px.`));
    return true;
  };

  const changePreset = (id: string) => {
    if (id === "custom") {
      setCustomMode(true);
      setCustomDraft({ width: String(size.width), height: String(size.height) });
      return;
    }
    const preset = MAP_SIZE_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    setCustomMode(false);
    setCustomDraft(null);
    changeSize({ width: preset.width, height: preset.height });
  };

  const applyCustomSize = () => {
    if (changeSize({ width: Number(customWidth), height: Number(customHeight) })) setCustomDraft(null);
  };

  useEffect(() => {
    mounted.current = true;
    void Promise.resolve().then(initialize);
    return () => {
      mounted.current = false;
      initRun.current += 1;
    };
    // Inicializa una sola vez; las recargas manuales usan initialize.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner]);
  useEffect(() => {
    if (!workspace) return;
    background(workspace.imagenMapa ? `/api/mapas/imagen?path=${encodeURIComponent(workspace.imagenMapa)}` : null);
    if (shapes !== lastShapes.current) { dirty.current = true; lastShapes.current = shapes; }
    try { cacheWorkspace({ ...workspace, shapes }); }
    // El error de almacenamiento se comunica fuera de la sincronización del efecto.
    catch { queueMicrotask(() => setMessage(failure("No se pudo guardar el borrador en este navegador. Guarda el mapa antes de salir."))); }
  }, [shapes, workspace, background]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirty.current) { event.preventDefault(); event.returnValue = ""; } };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, []);
  const { mutate: saveWorkspaceMutation } = mutations.save;
  const saveMap = useCallback(() => {
    if (!workspace || busy) return;
    saveWorkspaceMutation({ ...workspace, shapes, ancho: size.width, alto: size.height });
  }, [workspace, busy, shapes, size.width, size.height, saveWorkspaceMutation]);
  // cada mutación conserva sus variables: se repite exactamente la operación que falló
  const retry = () => {
    const { save, open, delete: remove, upload } = mutations;
    if (lastOperation === "save" && save.variables) save.mutate(save.variables);
    else if (lastOperation === "open" && open.variables) open.mutate(open.variables);
    else if (lastOperation === "delete" && remove.variables) remove.mutate(remove.variables);
    else if (lastOperation === "upload" && upload.variables) upload.mutate(upload.variables);
  };
  useEffect(() => {
    if (!registerSave) return;
    registerSave(saveMap);
    return () => registerSave(() => {});
  }, [registerSave, saveMap]);
  const startNewMap = () => {
    if (!workspace) return;
    resetEditor(workspace.owner); setChoice(""); setMessage(success("Mapa nuevo, todavía sin guardar."));
  };
  return <section aria-label="Guardar y cargar mapas" className="map-controls">
    <label>Nombre del mapa <Input aria-label="Nombre del mapa" maxLength={100} disabled={!workspace || busy} value={workspace?.nombre ?? ""} onChange={(e) => { if (workspace) { dirty.current = true; setWorkspace({ ...workspace, nombre: e.target.value }); } }} /></label>
    <Button type="button" disabled={!workspace || busy} loading={busy} onClick={saveMap} title="Save (Ctrl+S) · Guardar mapa" aria-keyshortcuts="Control+S Meta+S">Guardar mapa</Button>
    <label>Imagen de fondo <input type="file" accept="image/png,image/jpeg,image/webp" disabled={!workspace || busy} onChange={(e) => {
      const file = e.target.files?.[0]; e.target.value = "";
      if (!file || !workspace) return;
      mutations.upload.mutate(file);
    }} /></label>
    <button type="button" disabled={!workspace?.imagenMapa || busy} onClick={() => { if (workspace) { dirty.current = true; setWorkspace({ ...workspace, imagenMapa: null }); setMessage(success("Fondo quitado. Guarda el mapa para conservar el cambio.")); } }}>Quitar fondo</button>
    <div className="map-size-control">
      <label htmlFor="map-size">Tamaño del mapa</label>
      <select id="map-size" aria-label="Tamaño del mapa" disabled={!workspace || busy} value={customMode ? "custom" : presetId ?? "custom"} onChange={(event) => changePreset(event.target.value)}>
        {(["Pantalla", "Papel"] as const).map((group) => <optgroup key={group} label={group}>{MAP_SIZE_PRESETS.filter((preset) => preset.group === group).map((preset) => <option key={preset.id} value={preset.id}>{preset.label}</option>)}</optgroup>)}
        <option value="custom">Personalizado</option>
      </select>
    </div>
    {(customMode || !presetId) && <div className="map-size-custom">
      <label>Ancho (px)<input aria-label="Ancho del mapa" type="number" min={MAP_SIZE_MIN} max={MAP_SIZE_MAX} step={1} disabled={!workspace || busy} value={customWidth} onChange={(event) => setCustomDraft({ width: event.target.value, height: customHeight })} /></label>
      <label>Alto (px)<input aria-label="Alto del mapa" type="number" min={MAP_SIZE_MIN} max={MAP_SIZE_MAX} step={1} disabled={!workspace || busy} value={customHeight} onChange={(event) => setCustomDraft({ width: customWidth, height: event.target.value })} /></label>
      <button type="button" disabled={!workspace || busy} onClick={applyCustomSize}>Aplicar tamaño</button>
    </div>}
    <button type="button" disabled={!workspace || busy} onClick={() => setConfirming("new")}>Nuevo mapa</button>
    <label>Mapas guardados <select aria-label="Mapas guardados" value={choice} onChange={(e) => setChoice(e.target.value)}><option value="">Seleccionar…</option>{maps.map((map) => <option key={map.idMapa} value={map.idMapa}>{map.nombre}</option>)}</select></label>
    {mapsQuery.data && (
      <p role="status" aria-live="polite">
        {mapsQuery.isFetchingNextPage
          ? "Cargando más mapas…"
          : maps.length === 0
            ? "No hay mapas guardados."
            : `Se cargaron ${maps.length} ${maps.length === 1 ? "mapa" : "mapas"} guardados.`}
      </p>
    )}
    {mapsQuery.hasNextPage && (
      <Button
        type="button"
        variant="secondary"
        loading={mapsQuery.isFetchingNextPage}
        aria-busy={mapsQuery.isFetchingNextPage}
        disabled={!workspace || busy || mapsQuery.isFetchingNextPage}
        onClick={() => void mapsQuery.fetchNextPage()}
      >
        {mapsQuery.isFetchingNextPage ? "Cargando mapas…" : "Cargar más mapas"}
      </Button>
    )}
    <button type="button" disabled={!workspace || !choice || busy} onClick={() => setConfirming("load")}>Cargar</button>
    <button type="button" disabled={!workspace || !choice || busy} onClick={() => setConfirming("delete")}>Eliminar</button>
    <Alert
      className="map-feedback"
      variant={
        message.tone === "error"
          ? "error"
          : message.tone === "success"
            ? "success"
            : "info"
      }
    >
      {message.text}
      {loadFailed && <Button type="button" variant="secondary" className="map-feedback-action" disabled={loading || busy} onClick={() => void initialize()}>Reintentar carga</Button>}
      {!loadFailed && message.tone === "error" && message.action === "retry" && <Button type="button" variant="secondary" className="map-feedback-action" disabled={busy} onClick={retry}>Reintentar</Button>}
      {needsLogin && <a href="/iniciar-sesion" className="map-feedback-action">Iniciar sesión</a>}
    </Alert>
    {mapsQuery.isError && listErrorMessage && (
      <Alert className="map-feedback" variant="error">
        {listErrorMessage.text}
        {listNeedsLogin && <a href="/iniciar-sesion" className="map-feedback-action">Iniciar sesión</a>}
        <Button type="button" variant="secondary" className="map-feedback-action" disabled={mapsQuery.isFetching || busy} onClick={() => void mapsQuery.refetch()}>Reintentar lista</Button>
      </Alert>
    )}
    <ConfirmDialog open={confirming === "new"} title="¿Crear un mapa nuevo?" description="Los cambios sin guardar del mapa actual se descartarán. Guarda el mapa antes si quieres conservarlos."
      confirmLabel="Crear mapa nuevo" onCancel={() => setConfirming(null)} onConfirm={() => { setConfirming(null); startNewMap(); }} />
    <ConfirmDialog open={confirming === "load"} title="¿Abrir el mapa guardado?" description="Se abrirá la versión guardada del mapa elegido y se descartará el borrador actual."
      confirmLabel="Abrir mapa" onCancel={() => setConfirming(null)} onConfirm={() => { setConfirming(null); if (choice) mutations.open.mutate(choice); }} />
    <ConfirmDialog open={confirming === "delete"} title="¿Eliminar el mapa guardado?" description="Se eliminará permanentemente este mapa con sus figuras, áreas e imágenes. Si es el mapa abierto, se empezará uno nuevo sin guardar. Esta acción no se puede deshacer."
      confirmLabel="Eliminar mapa" onCancel={() => setConfirming(null)} onConfirm={() => { setConfirming(null); if (choice) mutations.delete.mutate(choice); }} />
  </section>;
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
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
import { api, ApiError, cacheWorkspace, cachedWorkspace, deleteMap, hydrate, saveWorkspace, type CloudMap, type Workspace } from "@/lib/mapas/cloud";
import { pointsWithinRect } from "@/lib/mapas/geometry";
import { failure, messageFor, progress, success, type MessageContext, type UserMessage } from "@/lib/client/user-messages";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { Shape } from "@/lib/mapas/types";
import { queryKeys } from "@/lib/query/query-keys";

type MapListItem = { idMapa: string; nombre: string };
const MAPS_PAGE_SIZE = 50;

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
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [message, setMessage] = useState<UserMessage>(progress("Preparando el editor…"));
  const [confirming, setConfirming] = useState<"new" | "load" | "delete" | null>(null);
  const lastRun = useRef<{ operation: () => Promise<void>; context: MessageContext; pending: string } | null>(null);
  const [customMode, setCustomMode] = useState(!findMapSizePreset(size.width, size.height));
  const [customDraft, setCustomDraft] = useState<{ width: string; height: string } | null>(null);
  const dirty = useRef(false);
  const lastShapes = useRef(shapes);
  const mounted = useRef(false);
  const initRun = useRef(0);
  const presetId = findMapSizePreset(size.width, size.height)?.id;
  const customWidth = customDraft?.width ?? String(size.width);
  const customHeight = customDraft?.height ?? String(size.height);
  const queryClient = useQueryClient();
  const mapListKey = queryKeys.mapas.list(1, owner);
  const mapsQuery = useInfiniteQuery({
    queryKey: mapListKey,
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api<MapListItem[]>(`/api/mapas?pagina=${pageParam}`),
    getNextPageParam: (lastPage, pages) =>
      lastPage.length === MAPS_PAGE_SIZE ? pages.length + 1 : undefined,
    retry: false,
  });
  const maps = mapsQuery.data?.pages.flat() ?? [];
  const listNeedsLogin =
    mapsQuery.isError &&
    mapsQuery.error instanceof ApiError &&
    mapsQuery.error.status === 401;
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

  const saveMutation = useMutation({
    mutationFn: (nextWorkspace: Workspace) => saveWorkspace(nextWorkspace),
    onSuccess: (saved) => {
      apply(saved);
      setMessage(success("Mapa guardado correctamente."));
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: mapListKey });
    },
  });
  const saveWorkspaceMutation = saveMutation.mutateAsync;

  const initialize = async () => {
    const currentRun = ++initRun.current;
    const alive = () => mounted.current && initRun.current === currentRun;

    setLoadFailed(false);
    setLoading(true);
    setMessage(progress("Preparando el editor…"));
    lock(true);
    try {
      if (!alive()) return;

      const cached = cachedWorkspace();
      if (cached?.owner === owner) apply(cached);
      else apply({ owner, nombre: "Mi mapa", ancho: DEFAULT_MAP_SIZE.width, alto: DEFAULT_MAP_SIZE.height, shapes: [] });
      setMessage(success("Listo. Pulsa Guardar mapa para conservar tus cambios."));
    } catch (e) {
      if (alive()) {
        if (e instanceof ApiError && e.status === 401) setNeedsLogin(true);
        setMessage(messageFor(e, "session"));
        setLoadFailed(true);
      }
    } finally {
      if (alive()) {
        setLoading(false);
        lock(false);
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
  const run = useCallback(async (operation: () => Promise<void>, context: MessageContext, pending: string) => {
    if (busy) return;
    lastRun.current = { operation, context, pending };
    setBusy(true); lock(true); setMessage(progress(pending));
    try {
      await operation();
      setNeedsLogin(false);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setNeedsLogin(true);
      setMessage(messageFor(e, context));
    } finally { setBusy(false); lock(false); }
  }, [busy, lock]);
  const retry = () => { const last = lastRun.current; if (last) void run(last.operation, last.context, last.pending); };
  const saveMap = useCallback(async () => {
    if (!workspace) return;
    await saveWorkspaceMutation({
      ...workspace,
      shapes,
      ancho: size.width,
      alto: size.height,
    });
  }, [workspace, shapes, size.width, size.height, saveWorkspaceMutation]);
  useEffect(() => {
    if (!registerSave) return;
    registerSave(() => {
      if (!workspace || busy) return;
      void run(saveMap, "map-save", "Guardando el mapa…");
    });
    return () => registerSave(() => {});
  }, [registerSave, workspace, busy, run, saveMap]);
  const loadMap = async () => {
    if (!workspace || !choice) return;
    apply(hydrate(await api<CloudMap>(`/api/mapas/${choice}`), workspace.owner)); setMessage(success("Mapa cargado correctamente."));
  };
  const startNewMap = () => {
    if (!workspace) return;
    apply({ owner: workspace.owner, nombre: "Mi mapa", ancho: DEFAULT_MAP_SIZE.width, alto: DEFAULT_MAP_SIZE.height, shapes: [] }); setChoice(""); setMessage(success("Mapa nuevo, todavía sin guardar."));
  };
  const deleteSelectedMap = async () => {
    if (!workspace || !choice) return;
    const removing = choice;
    await deleteMap(removing);
    queryClient.setQueryData<InfiniteData<MapListItem[], number>>(
      mapListKey,
      (current) =>
        current && {
          ...current,
          pages: current.pages.map((page) =>
            page.filter((map) => map.idMapa !== removing),
          ),
        },
    );
    if (workspace.id === removing) {
      apply({ owner: workspace.owner, nombre: "Mi mapa", ancho: DEFAULT_MAP_SIZE.width, alto: DEFAULT_MAP_SIZE.height, shapes: [] });
      setMessage(success("Mapa eliminado. Se creó un mapa nuevo sin guardar."));
    } else {
      setMessage(success("Mapa eliminado correctamente."));
    }
    setChoice("");
    await queryClient.invalidateQueries({ queryKey: mapListKey });
  };
  return <section aria-label="Guardar y cargar mapas" className="map-controls">
    <label>Nombre del mapa <Input aria-label="Nombre del mapa" maxLength={100} disabled={!workspace || busy} value={workspace?.nombre ?? ""} onChange={(e) => { if (workspace) { dirty.current = true; setWorkspace({ ...workspace, nombre: e.target.value }); } }} /></label>
    <Button type="button" disabled={!workspace || busy} loading={busy} onClick={() => void run(saveMap, "map-save", "Guardando el mapa…")} title="Save (Ctrl+S) · Guardar mapa" aria-keyshortcuts="Control+S Meta+S">Guardar mapa</Button>
    <label>Imagen de fondo <input type="file" accept="image/png,image/jpeg,image/webp" disabled={!workspace || busy} onChange={(e) => {
      const file = e.target.files?.[0]; e.target.value = "";
      if (!file || !workspace) return;
      void run(async () => {
        if (!file.size || file.size > 2 * 1024 * 1024) throw new Error("La imagen debe pesar hasta 2 MiB. Usa una imagen más ligera.");
        const { path } = await api<{ path: string }>("/api/mapas/imagen", { method: "POST", headers: { "Content-Type": file.type }, body: file });
        dirty.current = true; setWorkspace({ ...workspace, imagenMapa: path }); setMessage(success("Fondo preparado. Guarda el mapa para conservar el fondo."));
      }, "map-image", "Subiendo la imagen de fondo…");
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
      confirmLabel="Abrir mapa" onCancel={() => setConfirming(null)} onConfirm={() => { setConfirming(null); void run(loadMap, "map-load", "Abriendo el mapa…"); }} />
    <ConfirmDialog open={confirming === "delete"} title="¿Eliminar el mapa guardado?" description="Se eliminará permanentemente este mapa con sus figuras, áreas e imágenes. Si es el mapa abierto, se empezará uno nuevo sin guardar. Esta acción no se puede deshacer."
      confirmLabel="Eliminar mapa" onCancel={() => setConfirming(null)} onConfirm={() => { setConfirming(null); void run(deleteSelectedMap, "map-delete", "Eliminando el mapa…"); }} />
  </section>;
}

"use client";
import { useEffect, useRef, useState } from "react";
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
import { api, ApiError, cacheWorkspace, cachedWorkspace, hydrate, saveWorkspace, type CloudMap, type Workspace } from "./cloud";
import { pointsWithinRect } from "./geometry";
import type { Shape } from "./types";

export default function MapControls({ shapes, replace, lock, background, size, onSize }: {
  shapes: Shape[];
  replace: (shapes: Shape[]) => void;
  lock: (locked: boolean) => void;
  background: (src: string | null) => void;
  size: MapSize;
  onSize: (size: MapSize) => void;
}) {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [maps, setMaps] = useState<{ idMapa: string; nombre: string }[]>([]);
  const [choice, setChoice] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [message, setMessage] = useState("Iniciando…");
  const [customMode, setCustomMode] = useState(!findMapSizePreset(size.width, size.height));
  const [customDraft, setCustomDraft] = useState<{ width: string; height: string } | null>(null);
  const dirty = useRef(false);
  const lastShapes = useRef(shapes);
  const mounted = useRef(false);
  const initRun = useRef(0);
  const presetId = findMapSizePreset(size.width, size.height)?.id;
  const customWidth = customDraft?.width ?? String(size.width);
  const customHeight = customDraft?.height ?? String(size.height);

  const apply = (next: Workspace) => {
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
  };

  const refreshMaps = async () => {
    try {
      const list = await api<{ idMapa: string; nombre: string }[]>("/api/mapas");
      setMaps(list);
      return true;
    } catch {
      return false;
    }
  };

  const initialize = async () => {
    const currentRun = ++initRun.current;
    const alive = () => mounted.current && initRun.current === currentRun;

    setLoadFailed(false);
    setNeedsLogin(false);
    setLoading(true);
    setMessage("Iniciando…");
    lock(true);
    try {
      const session = await api<{ user?: { idAdmin?: string; idEmp?: string }; invalido?: boolean; authError?: boolean }>("/api/auth/session");
      if (session.authError) throw new Error("No se pudo verificar la sesión. Inténtalo de nuevo.");
      if (!session.user?.idAdmin || !session.user?.idEmp || session.invalido) {
        setNeedsLogin(true);
        throw new Error("Tu sesión expiró. Inicia sesión de nuevo para cargar o guardar mapas.");
      }
      const owner = session.user.idEmp;
      if (!alive()) return;

      const cached = cachedWorkspace();
      if (cached?.owner === owner) apply(cached);
      else apply({ owner, nombre: "Mi mapa", ancho: DEFAULT_MAP_SIZE.width, alto: DEFAULT_MAP_SIZE.height, shapes: [] });
      setMessage("Listo. Pulsa Guardar mapa para conservar tus cambios.");

      try {
        const list = await api<{ idMapa: string; nombre: string }[]>("/api/mapas");
        if (alive()) setMaps(list);
      } catch {
        if (alive()) setMessage("Listo. Pulsa Guardar mapa para conservar tus cambios. No se pudo cargar la lista de mapas guardados.");
      }
    } catch (e) {
      if (alive()) {
        if (e instanceof ApiError && e.status === 401) setNeedsLogin(true);
        setMessage(e instanceof Error ? e.message : "No se pudo iniciar");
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
      setMessage(`El tamaño debe estar entre ${MAP_SIZE_MIN} y ${MAP_SIZE_MAX} px por lado.`);
      return false;
    }
    if (next.width === size.width && next.height === size.height) return true;
    const rect = { x: 0, y: 0, width: next.width, height: next.height };
    if (shapes.some((shape) => !pointsWithinRect(shape.points, rect))) {
      setMessage("No se puede reducir el área: hay figuras fuera del nuevo tamaño. Muévelas o elimínalas primero.");
      return false;
    }
    dirty.current = true;
    setWorkspace({ ...workspace, ancho: next.width, alto: next.height });
    onSize(next);
    setMessage(`Tamaño del mapa: ${next.width} × ${next.height} px.`);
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
  }, []);
  useEffect(() => {
    if (!workspace) return;
    background(workspace.imagenMapa ? `/api/mapas/imagen?path=${encodeURIComponent(workspace.imagenMapa)}` : null);
    if (shapes !== lastShapes.current) { dirty.current = true; lastShapes.current = shapes; }
    try { cacheWorkspace({ ...workspace, shapes }); }
    // El error de almacenamiento se comunica fuera de la sincronización del efecto.
    catch { queueMicrotask(() => setMessage("No se pudo guardar el borrador en este navegador. Guarda el mapa antes de salir.")); }
  }, [shapes, workspace, background]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirty.current) { event.preventDefault(); event.returnValue = ""; } };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, []);
  const run = async (operation: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); lock(true); setMessage("Procesando…");
    try {
      await operation();
      setNeedsLogin(false);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setNeedsLogin(true);
        setMessage("Tu sesión expiró. Inicia sesión de nuevo para continuar.");
      } else setMessage(e instanceof Error ? e.message : "No se pudo completar");
    } finally { setBusy(false); lock(false); }
  };
  return <section aria-label="Guardar y cargar mapas" className="map-controls">
    <label>Nombre del mapa <input aria-label="Nombre del mapa" maxLength={100} disabled={!workspace || busy} value={workspace?.nombre ?? ""} onChange={(e) => { if (workspace) { dirty.current = true; setWorkspace({ ...workspace, nombre: e.target.value }); } }} className="rounded border p-2" /></label>
    <button disabled={!workspace || busy} className="rounded bg-forest px-4 py-2 text-mint disabled:opacity-50" onClick={() => void run(async () => {
      if (!workspace) return;
      const saved = await saveWorkspace({ ...workspace, shapes, ancho: size.width, alto: size.height }); apply(saved);
      const listUpdated = await refreshMaps();
      setMessage(listUpdated ? "Mapa guardado correctamente." : "Mapa guardado correctamente. No se pudo actualizar la lista.");
    })}>Guardar mapa</button>
    <label>Imagen de fondo <input type="file" accept="image/png,image/jpeg,image/webp" disabled={!workspace || busy} onChange={(e) => {
      const file = e.target.files?.[0]; e.target.value = "";
      if (!file || !workspace) return;
      void run(async () => {
        if (!file.size || file.size > 2 * 1024 * 1024) throw new Error("La imagen debe pesar hasta 2 MiB.");
        const { path } = await api<{ path: string }>("/api/mapas/imagen", { method: "POST", headers: { "Content-Type": file.type }, body: file });
        dirty.current = true; setWorkspace({ ...workspace, imagenMapa: path }); setMessage("Fondo preparado. Guarda el mapa para conservar el fondo.");
      });
    }} /></label>
    <button disabled={!workspace?.imagenMapa || busy} onClick={() => { if (workspace) { dirty.current = true; setWorkspace({ ...workspace, imagenMapa: null }); } }}>Quitar fondo</button>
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
    <button disabled={!workspace || busy} onClick={() => {
      if (!workspace || !window.confirm("¿Crear otro mapa? Los cambios sin guardar del actual se descartarán.")) return;
      apply({ owner: workspace.owner, nombre: "Mi mapa", ancho: DEFAULT_MAP_SIZE.width, alto: DEFAULT_MAP_SIZE.height, shapes: [] }); setChoice(""); setMessage("Mapa nuevo, todavía sin guardar.");
    }}>Nuevo mapa</button>
    <label>Mapas guardados <select aria-label="Mapas guardados" value={choice} onChange={(e) => setChoice(e.target.value)}><option value="">Seleccionar…</option>{maps.map((map) => <option key={map.idMapa} value={map.idMapa}>{map.nombre}</option>)}</select></label>
    <button disabled={!workspace || !choice || busy} onClick={() => void run(async () => {
      if (!workspace || !window.confirm("Se abrirá la versión guardada del mapa y se descartará el borrador actual. ¿Continuar?")) return;
      apply(hydrate(await api<CloudMap>(`/api/mapas/${choice}`), workspace.owner)); setMessage("Mapa cargado correctamente.");
    })}>Cargar</button>
    {loadFailed && <button type="button" disabled={loading || busy} onClick={() => void initialize()}>Reintentar carga</button>}
    {needsLogin && <a href="/log-in" className="inline-flex min-h-11 items-center rounded bg-forest px-4 py-2 text-mint">Iniciar sesión</a>}
    <p role="status" className="w-full">{message}</p>
  </section>;
}

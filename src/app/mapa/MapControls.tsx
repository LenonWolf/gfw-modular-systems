"use client";
import { useEffect, useRef, useState } from "react";
import { api, cacheWorkspace, cachedWorkspace, hydrate, saveWorkspace, type CloudMap, type Workspace } from "./cloud";
import type { Shape } from "./types";

export default function MapControls({ shapes, replace, lock, background }: { shapes: Shape[]; replace: (shapes: Shape[]) => void; lock: (locked: boolean) => void; background: (src: string | null) => void }) {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [maps, setMaps] = useState<{ idMapa: string; nombre: string }[]>([]);
  const [choice, setChoice] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Iniciando…");
  const dirty = useRef(false);
  const lastShapes = useRef(shapes);
  const apply = (next: Workspace) => { cacheWorkspace(next); setWorkspace(next); replace(next.shapes); lastShapes.current = next.shapes; dirty.current = false; };
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const session = await api<{ user?: { idEmp?: string } }>("/api/auth/session");
        const owner = session.user?.idEmp;
        if (!owner) throw new Error("Inicia sesión para cargar o guardar mapas.");
        const list = await api<{ idMapa: string; nombre: string }[]>("/api/mapas");
        if (!active) return;
        setMaps(list);
        const cached = cachedWorkspace();
        if (cached?.owner === owner) apply(cached);
        else apply({ owner, nombre: "Mi mapa", shapes: [] });
        lock(false);
        setMessage("Listo. Pulsa Guardar mapa para conservar tus cambios.");
      } catch (e) { if (active) setMessage(e instanceof Error ? e.message : "No se pudo iniciar"); }
    })();
    return () => { active = false; };
    // Inicializa una sola vez; los cambios se guardan en el efecto siguiente.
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
    try { await operation(); } catch (e) { setMessage(e instanceof Error ? e.message : "No se pudo completar"); }
    finally { setBusy(false); lock(false); }
  };
  return <section aria-label="Guardar y cargar mapas" className="map-controls">
    <label>Nombre del mapa <input aria-label="Nombre del mapa" maxLength={100} disabled={!workspace || busy} value={workspace?.nombre ?? ""} onChange={(e) => { if (workspace) { dirty.current = true; setWorkspace({ ...workspace, nombre: e.target.value }); } }} className="rounded border p-2" /></label>
    <button disabled={!workspace || busy} className="rounded bg-forest px-4 py-2 text-mint disabled:opacity-50" onClick={() => void run(async () => {
      if (!workspace) return;
      const saved = await saveWorkspace({ ...workspace, shapes }); apply(saved);
      setMessage("Mapa guardado correctamente.");
      setMaps(await api("/api/mapas"));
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
    <button disabled={!workspace || busy} onClick={() => {
      if (!workspace || !window.confirm("¿Crear otro mapa? Los cambios sin guardar del actual se descartarán.")) return;
      apply({ owner: workspace.owner, nombre: "Mi mapa", shapes: [] }); setChoice(""); setMessage("Mapa nuevo, todavía sin guardar.");
    }}>Nuevo mapa</button>
    <label>Mapas guardados <select aria-label="Mapas guardados" value={choice} onChange={(e) => setChoice(e.target.value)}><option value="">Seleccionar…</option>{maps.map((map) => <option key={map.idMapa} value={map.idMapa}>{map.nombre}</option>)}</select></label>
    <button disabled={!workspace || !choice || busy} onClick={() => void run(async () => {
      if (!workspace || !window.confirm("Se abrirá la versión guardada del mapa y se descartará el borrador actual. ¿Continuar?")) return;
      apply(hydrate(await api<CloudMap>(`/api/mapas/${choice}`), workspace.owner)); setMessage("Mapa cargado correctamente.");
    })}>Cargar</button>
    <p role="status" className="w-full">{message}</p>
  </section>;
}

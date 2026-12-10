"use client";

import { memo, useCallback, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type Ref } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion, useIsPresent, useReducedMotion, type Variants } from "motion/react";
import {
  Alert,
  Button,
  Card,
  Dropdown,
  Input,
  colors,
  spacing,
} from "@lenonwolf/scre-design-system";
import { Brand, Icon } from "@/components/onboarding/visuals";
import { eventDate, filterEvents, filterModules, type PaginaBitacora, type PanelEvent, type PanelIdentity, type PanelResources } from "./panel-data";
import { usePanelRecursos } from "@/hooks/use-panel-recursos";
import { useBitacora } from "@/hooks/use-bitacora";
import { esSesionExpirada } from "@/lib/client/http";
import { ACCIONES_BITACORA, type AccionBitacora } from "@/lib/validation/panel";
import { MapPreview } from "./map-preview";
import { PanelAreas } from "./panel-areas";
import { AdminCrudSection } from "./admin-crud";

const sections = [
  { id: "overview", label: "Resumen", description: "Una perspectiva clara de tu organización." },
  { id: "maps", label: "Mapas y áreas", description: "Explora los espacios y la información que los conecta." },
  { id: "modules", label: "Módulos informativos", description: "La información correcta, en el lugar indicado." },
  { id: "activity", label: "Bitácora", description: "Consulta el historial de cambios de tus recursos." },
  { id: "account", label: "Empresa y cuenta", description: "El contexto de tu organización y tu cuenta." },
] as const;
type Section = typeof sections[number]["id"];
// Transición vertical completa entre secciones: bajar en el menú sube el contenido actual y el nuevo
// entra desde abajo; subir hace lo contrario, a velocidad y opacidad constantes.
const sectionOrder = (id: Section) => sections.findIndex((item) => item.id === id);
const sectionVariants: Variants = {
  enter: (direction: number) => ({ y: `${direction * 100}%`, opacity: 1 }),
  center: { y: "0%", opacity: 1, transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] } },
  exit: (direction: number) => ({ y: `${direction * -100}%`, opacity: 1, transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] } }),
};
const control = "min-h-11 rounded-lg border border-forest bg-transparent px-4 py-2 text-sm text-deep transition-colors hover:bg-mint motion-reduce:transition-none";
const field = "mt-2 min-h-11 w-full min-w-0 rounded-lg border border-forest bg-sage px-3 py-2 text-sm text-deep";
const card = "min-w-0 rounded-2xl border border-forest/35 bg-mint/30 p-5 sm:p-6";
const small = "font-mono text-xs uppercase tracking-widest";
// el Button del design system quita el outline en línea; este anillo #113323 (≥ 8:1 sobre tarjeta y alerta) lo repone
const dsFocus = "focus-visible:outline-solid! focus-visible:outline-2! focus-visible:outline-offset-2! focus-visible:outline-deep!";
const subscribeToHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

function Empty({ children }: { children: ReactNode }) {
  return <p role="status" className="rounded-xl border border-dashed border-forest p-6 text-sm leading-7">{children}</p>;
}

function Unavailable({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rounded-2xl border border-dashed border-forest p-6 sm:p-8"><Icon name="layers" /><h2 className="mt-4 text-lg font-medium">{title}</h2><p className="mt-3 max-w-prose text-sm leading-7">{children}</p></section>;
}

// Excepción nativa: navegación entre vistas con aria-current dentro de <nav> (Tabs de la biblioteca usa role="tablist")
// Contenedor animado de una sección. Mientras sale queda fuera del flujo, oculto para
// lectores de pantalla e inerte, así el teclado y las pruebas solo ven la sección activa.
// Con movimiento reducido se monta sin AnimatePresence: el cambio es inmediato y sin animación.
function SectionPresence({ reduced, direction, children }: { reduced: boolean; direction: number; children: ReactNode }) {
  return reduced ? children : <AnimatePresence mode="sync" initial={false} custom={direction}>{children}</AnimatePresence>;
}

function SectionTransition({ ref, direction, animateEntry, busy, reduced, children }: { ref?: Ref<HTMLDivElement>; direction: number; animateEntry: boolean; busy?: boolean; reduced: boolean; children: ReactNode }) {
  const isPresent = useIsPresent();
  const className = `absolute inset-0 flex flex-col overflow-y-auto bg-sage ${!reduced && !isPresent ? "pointer-events-none" : ""}`;
  if (reduced) {
    return <div ref={ref} data-testid="panel-section" aria-busy={busy} style={{ opacity: 1, transform: "none" }} className={className}>{children}</div>;
  }
  return <motion.div ref={ref} data-testid={isPresent ? "panel-section" : undefined} aria-hidden={isPresent ? undefined : true} inert={!isPresent} aria-busy={busy} custom={direction} variants={sectionVariants} initial={animateEntry ? "enter" : false} animate="center" exit="exit" className={className}>{children}</motion.div>;
}

function Navigation({ mobile = false, section, navigate }: { mobile?: boolean; section: Section; navigate: (section: Section) => void }) {
  return <nav aria-label={mobile ? "Secciones del panel móvil" : "Secciones del panel"} className="grid gap-2">
    {sections.map((item) => <button key={item.id} type="button" aria-current={section === item.id ? "page" : undefined} onClick={() => navigate(item.id)} className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm transition-colors focus-visible:outline-mint! motion-reduce:transition-none ${section === item.id ? "bg-mint font-semibold text-deep" : "text-mint hover:bg-forest"}`}>
      <span>{item.label}</span>{section === item.id && <span className="ml-auto" aria-hidden="true">↗</span>}
    </button>)}
  </nav>;
}

function SidebarFooter({ company, sessionAction }: { company: string; sessionAction: ReactNode }) {
  return <div className="mt-auto border-t border-mint/30 pt-5">
    <p className="break-words text-sm font-medium">{company}</p><p className="mt-2 text-xs leading-6">Sistema modular<br />Seguridad por diseño.</p>
    <div className="mt-5 text-sm">{sessionAction}</div>
  </div>;
}

// zona del navegador; en el servidor (y al hidratar) se usa UTC para que no haya mismatch
const sinSuscripcion = () => () => {};
function useZonaHoraria() {
  return useSyncExternalStore(
    sinSuscripcion,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    () => "UTC",
  );
}

// memo: al escribir en la búsqueda solo se dibujan los eventos que entran o salen del resultado
export const EventItem = memo(function EventItem({ event, zona }: { event: PanelEvent; zona: string }) {
  return <li className="grid gap-2 py-4 sm:grid-cols-[1fr_auto]">
    <div className="min-w-0">
      <p className="break-words text-sm font-semibold">{event.entity}</p>
      <p className="mt-1 break-words text-xs leading-6">{event.action} · {event.actor}</p>
    </div>
    <time dateTime={event.timestamp} className="text-xs leading-6 sm:text-right">{eventDate(event.timestamp, zona)}</time>
  </li>;
});

function EventList({ items }: { items: PanelEvent[] }) {
  const zona = useZonaHoraria();
  return items.length ? <ol className="divide-y divide-forest/25">{items.map((event) => <EventItem key={event.id} event={event} zona={zona} />)}</ol> : <Empty>No hay actividad para esta consulta.</Empty>;
}

// aviso común para fallos de una consulta; en 401 no tiene sentido reintentar
function QueryErrorAlert({ error, title, hasData, retrying, onRetry }: { error: unknown; title: string; hasData: boolean; retrying: boolean; onRetry: () => void }) {
  if (esSesionExpirada(error)) {
    return <Alert variant="error" title="Tu sesión expiró" className="mb-6">Inicia sesión de nuevo para seguir consultando el panel. <Link href="/iniciar-sesion" className="font-semibold underline underline-offset-4">Iniciar sesión</Link></Alert>;
  }
  return <Alert variant="error" title={title} className="mb-6">
    {hasData ? "Se muestra la última información disponible. " : ""}Revisa tu conexión e inténtalo de nuevo.{" "}
    <Button type="button" variant="secondary" className={`mt-3 ${dsFocus}`} loading={retrying} onClick={onRetry}>Reintentar</Button>
  </Alert>;
}

type PanelProps = {
  identity: PanelIdentity;
  // lo que leyó el servidor; se usa como initialData de las consultas del panel
  resources: PanelResources;
  // cursor de la segunda página de la bitácora (null si ya no hay más)
  eventsCursor?: string | null;
  // momento en que el servidor leyó resources, para saber cuándo pasan a estar viejos
  loadedAt?: number;
  preview?: boolean; sessionAction: ReactNode; companyLogo: ReactNode;
  initialMapId?: string; initialAreaId?: string; canManageAdmins?: boolean;
};

export function CompanyPanel({ preview = false, ...props }: PanelProps) {
  return <MotionConfig reducedMotion="user"><PanelContent preview={preview} {...props} /></MotionConfig>;
}

function PanelContent({ identity, resources: initialResources, eventsCursor = null, loadedAt, preview, sessionAction, companyLogo, initialMapId, initialAreaId, canManageAdmins }: PanelProps & { preview: boolean }) {
  const recursosQuery = usePanelRecursos({
    initialData: { maps: initialResources.maps, areas: initialResources.areas },
    initialDataUpdatedAt: loadedAt,
    preview,
  });
  // initialData garantiza datos desde la primera pintura
  const recursos = recursosQuery.data!;
  const resources = { ...initialResources, maps: recursos.maps, areas: recursos.areas };
  const bitacoraDisponible = initialResources.events !== null;
  const primeraPagina = useMemo<PaginaBitacora | undefined>(
    () => (initialResources.events ? { items: initialResources.events, nextCursor: eventsCursor } : undefined),
    [initialResources.events, eventsCursor],
  );
  const validInitialMap = resources.maps.some((item) => item.id === initialMapId) ? initialMapId : undefined;
  const [navigation, setNavigation] = useState({
    section: (validInitialMap ? "maps" : "overview") as Section,
    direction: 1,
  });
  const { section, direction } = navigation;
  const [mapId, setMapId] = useState(validInitialMap ?? resources.maps[0]?.id ?? "");
  const [areaId, setAreaId] = useState<string | undefined>(initialAreaId);
  const [moduleId, setModuleId] = useState<string>();
  const [moduleQuery, setModuleQuery] = useState("");
  const [moduleStatus, setModuleStatus] = useState("Todos");
  const [eventQuery, setEventQuery] = useState("");
  const [eventAction, setEventAction] = useState<AccionBitacora>("Todas");
  const [eventsAnnouncement, setEventsAnnouncement] = useState("");
  const loadMoreButton = useRef<HTMLButtonElement>(null);
  const historyEnd = useRef<HTMLParagraphElement>(null);
  const bitacoraOpciones = { primeraPagina, initialDataUpdatedAt: loadedAt, preview, enabled: bitacoraDisponible };
  // el resumen siempre muestra lo más reciente sin filtro; comparte caché con "Todas"
  const recientesQuery = useBitacora({ ...bitacoraOpciones, accion: "Todas" });
  const bitacoraQuery = useBitacora({ ...bitacoraOpciones, accion: eventAction });
  const menu = useRef<HTMLDialogElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reducedMotion = useReducedMotion();
  const hydrated = useSyncExternalStore(subscribeToHydration, clientSnapshot, serverSnapshot);
  const active = sections.find((item) => item.id === section)!;
  const map = resources.maps.find((item) => item.id === mapId);
  const areas = useMemo(() => recursos.areas.filter((item) => item.mapId === mapId), [recursos.areas, mapId]);
  const firstMap = recursos.maps[0];
  const firstMapAreas = useMemo(() => (firstMap ? recursos.areas.filter((item) => item.mapId === firstMap.id) : []), [recursos.areas, firstMap]);
  const modules = useMemo(() => filterModules(initialResources.modules ?? [], moduleQuery, moduleStatus), [initialResources.modules, moduleQuery, moduleStatus]);
  const selectedModule = modules.find((item) => item.id === moduleId);
  const loadedEvents = bitacoraQuery.data;
  // la acción ya se filtró en el servidor; aquí solo se busca por texto sobre lo cargado
  const events = useMemo(() => filterEvents(loadedEvents ?? [], eventQuery, eventAction), [loadedEvents, eventQuery, eventAction]);
  const recentEvents = useMemo(() => recientesQuery.data?.slice(0, 3) ?? [], [recientesQuery.data]);
  const counts = useMemo<[number, number, number | null]>(
    () => [recursos.conteo.mapas, recursos.conteo.areas, initialResources.modules?.length ?? null],
    [recursos.conteo, initialResources.modules],
  );

  const navigate = useCallback((next: Section) => {
    menu.current?.close();
    if (next !== section) {
      const nextDirection = sectionOrder(next) >= sectionOrder(section) ? 1 : -1;
      setNavigation({ section: next, direction: nextDirection });
      if (window.scrollY > 0) {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    }
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }, [section]);
  const openModule = useCallback((id: string) => {
    setModuleQuery(""); setModuleStatus("Todos"); setModuleId(id); navigate("modules");
  }, [navigate]);
  const selectArea = useCallback((id: string | undefined) => {
    setAreaId(id);
    if (!id) return;
    requestAnimationFrame(() => {
      const element = document.getElementById(`panel-area-${id}`);
      element?.focus({ preventScroll: true });
      element?.scrollIntoView?.({ block: "nearest", behavior: reducedMotion ? "instant" : "smooth" });
    });
  }, [reducedMotion]);
  const changeEventAction = useCallback((value: string) => {
    setEventAction(value as AccionBitacora);
    setEventsAnnouncement("");
  }, []);
  const { fetchNextPage, isFetchingNextPage } = bitacoraQuery;
  const loadMoreEvents = useCallback(async () => {
    // sin `loading` en el botón: deshabilitarlo le quitaría el foco a quien lo pulsó
    if (isFetchingNextPage) return;
    const before = loadedEvents?.length ?? 0;
    const hadFocus = document.activeElement === loadMoreButton.current;
    setEventsAnnouncement("");
    const result = await fetchNextPage();
    if (result.isError) return;
    const added = (result.data?.length ?? before) - before;
    setEventsAnnouncement(added === 1 ? "Se cargó 1 evento más." : `Se cargaron ${added} eventos más.`);
    // si ya no hay más, el botón desaparece: el foco pasa al aviso de fin en vez de perderse
    if (!result.hasNextPage && hadFocus) {
      requestAnimationFrame(() => historyEnd.current?.focus({ preventScroll: true }));
    }
  }, [fetchNextPage, isFetchingNextPage, loadedEvents]);
  return <div className="h-svh overflow-hidden bg-sage text-deep lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
    <aside className="sticky top-0 hidden h-svh flex-col bg-deep p-6 text-mint lg:flex">
      <Brand inverse href={preview ? "/preview/panel" : "/panel"} label={preview ? "GFW Modular Systems, inicio de la demostración del panel" : "GFW Modular Systems, ir al panel"} onClick={() => navigate("overview")} /><p className={`${small} mt-12 mb-5 text-mint`}>Espacio de trabajo</p><Navigation section={section} navigate={navigate} />
      <SidebarFooter company={identity.company} sessionAction={sessionAction} />
    </aside>
    <div className="min-w-0 flex h-svh flex-col overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-forest/30 px-5 py-4 sm:px-8 xl:px-12">
        <div className="flex min-w-0 items-center gap-3"><Button ref={menuButton} type="button" variant="secondary" className={`lg:hidden! ${dsFocus}`} aria-haspopup="dialog" onClick={() => menu.current?.showModal()}>Menú</Button><p className="text-xs leading-6"><span className="font-medium">Panel de empresa</span><br /><span>{preview ? "Vista de demostración" : "Sesión autenticada"}</span></p></div>
      </header>
      {/* Excepción nativa: drawer lateral; el Modal de la biblioteca es un cuadro centrado de 480 px */}
      <dialog ref={menu} aria-labelledby="panel-menu-title" onClose={() => menuButton.current?.focus()} className="fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-[min(88vw,320px)] max-w-none border-0 bg-deep p-6 text-mint backdrop:bg-deep/70">
        <div className="flex min-h-full flex-col">
          <div className="mb-8 flex items-center justify-between gap-3"><h2 id="panel-menu-title" className="font-medium">Navegación</h2><Button type="button" variant="primary" onClick={() => menu.current?.close()} className="focus-visible:outline-mint!" style={{ border: `1px solid ${colors.primaryText}` }}>Cerrar</Button></div><Navigation mobile section={section} navigate={navigate} />
          <div className="mt-8 flex flex-1 flex-col"><SidebarFooter company={identity.company} sessionAction={sessionAction} /></div>
        </div>
      </dialog>
      <main id="main-content" className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden">
        <SectionPresence reduced={Boolean(reducedMotion)} direction={direction}>
        <SectionTransition key={section} direction={direction} animateEntry={hydrated && !reducedMotion} busy={(section === "overview" || section === "maps") && recursosQuery.isFetching ? true : undefined} reduced={Boolean(reducedMotion)}>
          <div className="mx-auto flex w-full max-w-[1480px] flex-1 flex-col px-5 pt-7 pb-8 sm:px-8 sm:pt-9 xl:px-12">
          {preview && <Alert className="mb-7" variant="info" title="Demostración del panel">Mapas, módulos y actividad de ejemplo. Los cambios no se guardan.</Alert>}
          {recursosQuery.isError && (section === "overview" || section === "maps") && <QueryErrorAlert error={recursosQuery.error} title="No se pudieron actualizar los mapas y áreas" hasData retrying={recursosQuery.isFetching} onRetry={() => void recursosQuery.refetch()} />}
          <div className="mb-7"><p className={small}>{preview ? "Organización de ejemplo" : "Tu espacio en SCRE"}</p><h1 ref={heading} tabIndex={-1} className="mt-3 w-fit text-3xl font-medium tracking-tight sm:text-4xl">{active.label}</h1><p className="mt-3 text-sm leading-7">{active.description}</p></div>
          {section === "overview" && <div className="grid gap-6">
            <Card role="region" aria-label="Resumen de organización" className="min-w-0" style={{ padding: spacing.lg, borderColor: colors.borderSubtle }}><div className="flex flex-wrap items-start justify-between gap-4"><div className="min-w-0"><h2 className="break-words text-xl font-medium">Bienvenido, {identity.name}.</h2><p className="mt-2 break-words text-sm leading-6">{identity.company} · {identity.location}</p></div><span className="rounded-full border border-forest px-3 py-2 text-xs">{preview ? "Recursos de ejemplo" : "Mapas en solo lectura"}</span></div></Card>
            {/* Excepción nativa: tarjetas de resumen que navegan a una sección (etiqueta, número e icono) */}
            <div className="grid gap-3 sm:grid-cols-3">{(preview ? ["Mapas de ejemplo", "Áreas de ejemplo", "Módulos de ejemplo"] : ["Mapas guardados", "Áreas guardadas", "Módulos"]).map((label, index) => { const count = counts[index]; return <button key={label} type="button" onClick={() => navigate(index === 2 ? "modules" : "maps")} className={`${card} group flex min-h-28 items-end justify-between gap-3 text-left transition-colors hover:bg-mint motion-reduce:transition-none`} aria-label={count === null ? `Explorar ${label.toLowerCase()}: aún no disponible` : `Explorar ${label.toLowerCase()}: ${count}`}><span><span className={small}>{label}</span>{count === null ? <strong className="mt-3 block text-lg font-medium">No disponible</strong> : <strong className="mt-3 block font-mono text-4xl font-normal">{String(count).padStart(2, "0")}</strong>}</span>{count !== null && <Icon name="arrow" />}</button>; })}</div>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <Card role="region" aria-label="Una vista de tus espacios" className="min-w-0" style={{ padding: spacing.lg, borderColor: colors.borderSubtle }}><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-medium">Una vista de tus espacios</h2><Button type="button" variant="secondary" onClick={() => navigate("maps")}>Ver mapas <span aria-hidden="true">↗</span></Button></div>{firstMap ? <MapPreview map={firstMap} areas={firstMapAreas} /> : <Empty>{preview ? "No hay mapas de ejemplo disponibles." : <>Todavía no hay mapas guardados. <Link href="/mapa" className="font-semibold underline underline-offset-4">Crear tu primer mapa</Link></>}</Empty>}</Card>
              <Card role="region" aria-label="Actividad reciente" className="min-w-0" style={{ padding: spacing.lg, borderColor: colors.borderSubtle }}><p className={`${small} mb-2`}>{preview ? "Trazabilidad de ejemplo" : "Trazabilidad"}</p><h2 className="text-lg font-medium">Actividad reciente</h2>{!bitacoraDisponible ? <p className="mt-4 text-sm leading-7">La bitácora de actividad aún no está disponible.</p> : recientesQuery.isPending ? <p role="status" className="mt-4 text-sm leading-7">Cargando actividad…</p> : <EventList items={recentEvents} />}<Button type="button" variant="secondary" className="mt-4 w-full" onClick={() => navigate("activity")}>Consultar bitácora</Button></Card>
            </div>
          </div>}
          {section === "maps" && <div className="grid gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4"><Dropdown label={preview ? "Mapa de ejemplo" : "Mapa guardado"} options={resources.maps.map((item) => ({ value: item.id, label: item.name }))} value={mapId} onChange={(value) => { setMapId(value); setAreaId(undefined); }} className="w-full max-w-md" /><Link href="/mapa" className={control}>Abrir editor de mapas <span aria-hidden="true">↗</span></Link></div>
            {map ? <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(300px,1fr)]">
              <Card role="region" aria-label={map.name} className="min-w-0" style={{ padding: spacing.lg, borderColor: colors.borderSubtle }}>
                <h2 className="text-lg font-medium">{map.name}</h2>
                <p className="mt-2 mb-5 text-sm">{map.description}</p>
                <MapPreview map={map} areas={areas} selected={areaId} onSelect={selectArea} />
                <p className="mt-4 text-sm leading-7">Selecciona una figura para localizar su información en la lista de áreas.</p>
              </Card>
              <PanelAreas areas={areas} modules={resources.modules} selected={areaId} preview={preview} onSelect={selectArea} openModule={openModule} />
            </div> : <Empty>{preview ? "No hay mapas de ejemplo disponibles." : <>Todavía no hay mapas guardados. <Link href="/mapa" className="font-semibold underline underline-offset-4">Crear tu primer mapa</Link></>}</Empty>}
          </div>}
          {section === "modules" && !resources.modules && <Unavailable title="Módulos informativos aún no disponibles">Aquí podrás crear y consultar el contenido informativo vinculado a cada área de tus mapas. Mientras tanto, puedes preparar tus espacios en el editor de mapas. <Link href="/mapa" className="font-semibold underline underline-offset-4">Abrir editor de mapas</Link></Unavailable>}
          {section === "modules" && resources.modules && <div className="grid gap-6">
            <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)_auto]"><Input label="Buscar módulos" type="search" value={moduleQuery} onChange={(event) => { setModuleQuery(event.target.value); setModuleId(undefined); }} placeholder="Título del módulo" className="w-full min-w-0" /><label className="text-sm font-medium">Estado del módulo<select value={moduleStatus} onChange={(event) => { setModuleStatus(event.target.value); setModuleId(undefined); }} className={field}>{["Todos", "Publicado", "Borrador"].map((status) => <option key={status}>{status}</option>)}</select></label><Button type="button" variant="secondary" onClick={() => { setModuleQuery(""); setModuleStatus("Todos"); }}>Limpiar filtros</Button></div>
            <p role="status" className="text-xs">{modules.length} {preview ? "módulos de ejemplo encontrados" : "módulos encontrados"}</p>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">{/* Excepción nativa: tarjetas seleccionables con aria-pressed */}<div className="grid gap-3">{modules.map((item) => <button type="button" key={item.id} aria-pressed={moduleId === item.id} onClick={() => setModuleId(item.id)} className={`${card} text-left transition-colors hover:bg-mint motion-reduce:transition-none ${moduleId === item.id ? "border-forest bg-mint" : ""}`}><span className="mb-3 inline-flex items-center gap-2 rounded-full border border-forest px-3 py-1 text-xs"><Icon name={item.status === "Publicado" ? "check" : "layers"} />{item.status}{preview ? " · Ejemplo" : ""}</span><h2 className="break-words text-lg font-medium">{item.title}</h2>{moduleId === item.id && <span className="mt-2 block text-xs font-semibold">Seleccionado</span>}<p className="mt-2 text-xs leading-6">{resources.areas.find((area) => area.id === item.areaId)?.name ?? "Área no disponible"}</p></button>)}{!modules.length && <Empty>No encontramos módulos con esos filtros. Usa Limpiar filtros para volver a verlos.</Empty>}</div><section className={card} aria-label="Detalle del módulo" aria-live="polite">{selectedModule ? <><p className={small}>{preview ? "Contenido de ejemplo" : "Contenido"}</p><h2 className="mt-3 break-words text-xl font-medium">{selectedModule.title}</h2><p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7">{selectedModule.content}</p></> : <><Icon name="layers" /><h2 className="mt-4 text-lg font-medium">Información con propósito</h2><p className="mt-3 text-sm leading-7">Abre un módulo para consultar su contenido. Esta vista es de solo lectura.</p></>}</section></div>
          </div>}
          {section === "activity" && !bitacoraDisponible && <Unavailable title="Bitácora aún no disponible">Aquí podrás consultar quién creó, actualizó o consultó tus mapas y módulos, con fecha y hora. Esta sección se habilitará en una próxima versión.</Unavailable>}
          {section === "activity" && bitacoraDisponible && <div className="grid gap-6">
            <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)_auto]"><Input label="Buscar entidad" className="w-full min-w-0" type="search" value={eventQuery} onChange={(event) => setEventQuery(event.target.value)} placeholder="Mapa o módulo" /><Dropdown label="Acción" className="w-full" options={ACCIONES_BITACORA.map((action) => ({ label: action, value: action }))} value={eventAction} onChange={changeEventAction} /><Button type="button" variant="secondary" onClick={() => { setEventQuery(""); changeEventAction("Todas"); }}>Limpiar filtros</Button></div>
            {bitacoraQuery.isError && <QueryErrorAlert error={bitacoraQuery.error} title={bitacoraQuery.isFetchNextPageError ? "No se pudieron cargar más eventos" : "No se pudo cargar la bitácora"} hasData={Boolean(loadedEvents?.length)} retrying={bitacoraQuery.isFetching} onRetry={() => void (bitacoraQuery.isFetchNextPageError ? loadMoreEvents() : bitacoraQuery.refetch())} />}
            <Card role="region" aria-label="Historial de actividad" aria-busy={bitacoraQuery.isFetching} className="min-w-0" style={{ padding: spacing.lg, borderColor: colors.borderSubtle }}><h2 className="text-lg font-medium">{preview ? "Historial de ejemplo" : "Historial"}</h2>
              <p className="mt-2 text-xs leading-6">
                Solo lectura · Horarios en tu zona horaria
                {preview ? " · Estos eventos no representan acciones de tu cuenta." : ""}
              </p>
              {bitacoraQuery.isPending ? <p role="status" className="py-6 text-sm leading-7">Cargando eventos…</p> : bitacoraQuery.isError && !loadedEvents ? null : <EventList items={events} />}
              {bitacoraQuery.hasNextPage && <Button ref={loadMoreButton} type="button" variant="secondary" className={`mt-4 w-full ${dsFocus}`} aria-busy={isFetchingNextPage} onClick={() => void loadMoreEvents()}>{isFetchingNextPage ? "Cargando eventos…" : "Cargar más eventos"}</Button>}
              {bitacoraQuery.isSuccess && !bitacoraQuery.hasNextPage && Boolean(loadedEvents?.length) && <p ref={historyEnd} tabIndex={-1} className="mt-4 border-t focus-visible:outline-2 focus-visible:outline-deep border-forest/30 pt-4 text-xs leading-6">Llegaste al inicio del historial{eventAction === "Todas" ? "" : " para esta acción"}.</p>}
              <p role="status" aria-live="polite" className="sr-only">{eventsAnnouncement}</p>
            </Card>
          </div>}
          {section === "account" && <div className="grid gap-6"><div className="grid items-start gap-6 xl:grid-cols-2"><section className={card}><p className={small}>{preview ? "Empresa ficticia" : "Empresa de tu sesión"}</p><div className="mt-6 flex flex-wrap items-center gap-4">{companyLogo}<h2 className="min-w-0 flex-1 basis-44 break-words text-2xl font-medium">{identity.company}</h2></div><p className="mt-6 flex items-start gap-2 break-words text-sm leading-7"><Icon name="pin" />{identity.location}</p></section><section className={card}><p className={small}>{preview ? "Cuenta ficticia" : "Cuenta de tu sesión"}</p><h2 className="mt-3 text-xl font-medium">Datos del administrador</h2><dl className="mt-6 grid gap-5">{[["Nombre", identity.name], ["Correo", identity.email], ["Rol", identity.role]].map(([label, value]) => <div key={label}><dt className="text-xs">{label}</dt><dd className="mt-2 break-all text-sm font-medium leading-6">{value}</dd></div>)}</dl><p className="mt-6 border-t border-forest/30 pt-4 text-xs leading-6">Vista de consulta. La edición de los datos de la empresa y la cuenta aún no está disponible.</p></section></div><AdminCrudSection preview={preview} currentEmail={identity.email} currentRole={identity.roleCode} canManageInitial={canManageAdmins} /></div>}
          <footer className="mt-auto flex flex-wrap justify-between gap-3 border-t border-forest/30 pt-5 text-xs leading-6"><span>SCRE · Sistema modular</span><span>{preview ? "Consulta de recursos de ejemplo" : "Seguridad por diseño."}</span></footer>
          </div>
        </SectionTransition>
        </SectionPresence>
      </main>
    </div>
  </div>;
}

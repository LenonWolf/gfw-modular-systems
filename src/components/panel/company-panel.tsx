"use client";

import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { MotionConfig, motion, useReducedMotion } from "motion/react";
import { Brand, Icon } from "@/components/onboarding/visuals";
import { eventDate, filterEvents, filterModules, resourceCounts, type PanelEvent, type PanelIdentity, type PanelResources } from "./panel-data";
import { MapPreview } from "./map-preview";

const sections = [
  { id: "overview", label: "Resumen", description: "Una perspectiva clara de tu organización." },
  { id: "maps", label: "Mapas y áreas", description: "Explora los espacios y la información que los conecta." },
  { id: "modules", label: "Módulos informativos", description: "La información correcta, en el lugar indicado." },
  { id: "activity", label: "Bitácora", description: "Consulta el historial de cambios de tus recursos." },
  { id: "account", label: "Empresa y cuenta", description: "El contexto de tu organización y tu cuenta." },
] as const;
type Section = typeof sections[number]["id"];
const control = "min-h-11 rounded-lg border border-forest bg-transparent px-4 py-2 text-sm text-deep transition-colors hover:bg-mint motion-reduce:transition-none";
const field = "mt-2 min-h-11 w-full min-w-0 rounded-lg border border-forest bg-sage px-3 py-2 text-sm text-deep";
const card = "min-w-0 rounded-2xl border border-forest/35 bg-mint/30 p-5 sm:p-6";
const small = "font-mono text-xs uppercase tracking-widest";
const subscribeToHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

function Empty({ children }: { children: ReactNode }) {
  return <p role="status" className="rounded-xl border border-dashed border-forest p-6 text-sm leading-7">{children}</p>;
}

function Unavailable({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rounded-2xl border border-dashed border-forest p-6 sm:p-8"><Icon name="layers" /><h2 className="mt-4 text-lg font-medium">{title}</h2><p className="mt-3 max-w-prose text-sm leading-7">{children}</p></section>;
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

function EventList({ items }: { items: PanelEvent[] }) {
  return items.length ? <ol className="divide-y divide-forest/25">{items.map((event) => <li key={event.id} className="grid gap-2 py-4 sm:grid-cols-[1fr_auto]">
    <div className="min-w-0"><p className="break-words text-sm font-semibold">{event.entity}</p><p className="mt-1 break-words text-xs leading-6">{event.action} · {event.actor}</p></div><time dateTime={event.timestamp} className="text-xs leading-6 sm:text-right">{eventDate(event.timestamp)}</time>
  </li>)}</ol> : <Empty>No hay actividad para esta consulta.</Empty>;
}

export function CompanyPanel({ identity, resources, preview = false, sessionAction, companyLogo }: {
  identity: PanelIdentity; resources: PanelResources; preview?: boolean; sessionAction: ReactNode; companyLogo: ReactNode;
}) {
  return <MotionConfig reducedMotion="user"><PanelContent identity={identity} resources={resources} preview={preview} sessionAction={sessionAction} companyLogo={companyLogo} /></MotionConfig>;
}

function PanelContent({ identity, resources, preview, sessionAction, companyLogo }: {
  identity: PanelIdentity; resources: PanelResources; preview: boolean; sessionAction: ReactNode; companyLogo: ReactNode;
}) {
  const [section, setSection] = useState<Section>("overview");
  const [mapId, setMapId] = useState(resources.maps[0]?.id ?? "");
  const [areaId, setAreaId] = useState<string>();
  const [moduleId, setModuleId] = useState<string>();
  const [moduleQuery, setModuleQuery] = useState("");
  const [moduleStatus, setModuleStatus] = useState("Todos");
  const [eventQuery, setEventQuery] = useState("");
  const [eventAction, setEventAction] = useState("Todas");
  const menu = useRef<HTMLDialogElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reducedMotion = useReducedMotion();
  const hydrated = useSyncExternalStore(subscribeToHydration, clientSnapshot, serverSnapshot);
  const active = sections.find((item) => item.id === section)!;
  const map = resources.maps.find((item) => item.id === mapId);
  const areas = resources.areas.filter((item) => item.mapId === mapId);
  const area = areas.find((item) => item.id === areaId);
  const modules = filterModules(resources.modules ?? [], moduleQuery, moduleStatus);
  const selectedModule = modules.find((item) => item.id === moduleId);
  const events = filterEvents(resources.events ?? [], eventQuery, eventAction);
  const counts = resourceCounts(resources);

  function navigate(next: Section) {
    menu.current?.close();
    setSection(next);
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }
  function openModule(id: string) {
    setModuleQuery(""); setModuleStatus("Todos"); setModuleId(id); navigate("modules");
  }
  return <div className="min-h-svh bg-sage text-deep lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
    <aside className="sticky top-0 hidden h-svh flex-col bg-deep p-6 text-mint lg:flex">
      <Brand inverse href={preview ? "/preview/panel" : "/panel"} label={preview ? "GFW Modular Systems, inicio de la demostración del panel" : "GFW Modular Systems, ir al panel"} onClick={() => navigate("overview")} /><p className={`${small} mt-12 mb-5 text-mint`}>Espacio de trabajo</p><Navigation section={section} navigate={navigate} />
      <SidebarFooter company={identity.company} sessionAction={sessionAction} />
    </aside>
    <div className="min-w-0">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-forest/30 px-5 py-4 sm:px-8 xl:px-12">
        <div className="flex min-w-0 items-center gap-3"><button ref={menuButton} type="button" className={`${control} lg:hidden`} aria-haspopup="dialog" onClick={() => menu.current?.showModal()}>Menú</button><p className="text-xs leading-6"><span className="font-medium">Panel de empresa</span><br /><span>{preview ? "Vista de demostración" : "Sesión autenticada"}</span></p></div>
      </header>
      <dialog ref={menu} aria-labelledby="panel-menu-title" onClose={() => menuButton.current?.focus()} className="fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-[min(88vw,320px)] max-w-none border-0 bg-deep p-6 text-mint backdrop:bg-deep/70">
        <div className="flex min-h-full flex-col">
          <div className="mb-8 flex items-center justify-between gap-3"><h2 id="panel-menu-title" className="font-medium">Navegación</h2><button type="button" onClick={() => menu.current?.close()} className="min-h-11 min-w-11 rounded-lg border border-mint px-3 text-sm focus-visible:outline-mint!">Cerrar</button></div><Navigation mobile section={section} navigate={navigate} />
          <div className="mt-8 flex flex-1 flex-col"><SidebarFooter company={identity.company} sessionAction={sessionAction} /></div>
        </div>
      </dialog>
      <main id="main-content" className="mx-auto max-w-[1480px] px-5 pt-7 pb-8 sm:px-8 sm:pt-9 xl:px-12">
        {preview && <div className="mb-7 flex items-start gap-3 rounded-xl border border-forest bg-mint px-4 py-3 text-xs leading-6"><Icon name="layers" /><p><strong>Demostración del panel. </strong>Mapas, módulos y actividad de ejemplo. Los cambios no se guardan.</p></div>}
        <div className="mb-7"><p className={small}>{preview ? "Organización de ejemplo" : "Tu espacio en SCRE"}</p><h1 ref={heading} tabIndex={-1} className="mt-3 w-fit text-3xl font-medium tracking-tight sm:text-4xl">{active.label}</h1><p className="mt-3 text-sm leading-7">{active.description}</p></div>
        <motion.div key={section} data-testid="panel-section" initial={!hydrated || reducedMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : 0.18 }}>
          {section === "overview" && <div className="grid gap-6">
            <section className="flex flex-wrap items-start justify-between gap-4 border-t border-forest/30 pt-5"><div className="min-w-0"><h2 className="break-words text-xl font-medium">Bienvenido, {identity.name}.</h2><p className="mt-2 break-words text-sm leading-6">{identity.company} · {identity.location}</p></div><span className="rounded-full border border-forest px-3 py-2 text-xs">{preview ? "Recursos de ejemplo" : "Mapas en solo lectura"}</span></section>
            <div className="grid gap-3 sm:grid-cols-3">{(preview ? ["Mapas de ejemplo", "Áreas de ejemplo", "Módulos de ejemplo"] : ["Mapas guardados", "Áreas guardadas", "Módulos"]).map((label, index) => { const count = counts[index]; return <button key={label} type="button" onClick={() => navigate(index === 2 ? "modules" : "maps")} className={`${card} group flex min-h-28 items-end justify-between gap-3 text-left transition-colors hover:bg-mint motion-reduce:transition-none`} aria-label={count === null ? `Explorar ${label.toLowerCase()}: aún no disponible` : `Explorar ${label.toLowerCase()}: ${count}`}><span><span className={small}>{label}</span>{count === null ? <strong className="mt-3 block text-lg font-medium">No disponible</strong> : <strong className="mt-3 block font-mono text-4xl font-normal">{String(count).padStart(2, "0")}</strong>}</span><Icon name="arrow" /></button>; })}</div>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <section className={card}><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-medium">Una vista de tus espacios</h2><button type="button" className={control} onClick={() => navigate("maps")}>Ver mapas <span aria-hidden="true">↗</span></button></div>{resources.maps[0] ? <MapPreview map={resources.maps[0]} areas={resources.areas.filter((item) => item.mapId === resources.maps[0].id)} /> : <Empty>{preview ? "No hay mapas de ejemplo disponibles." : <>Todavía no hay mapas guardados. <Link href="/mapa" className="font-semibold underline underline-offset-4">Crear tu primer mapa</Link></>}</Empty>}</section>
              <section className={card}><p className={`${small} mb-2`}>{preview ? "Trazabilidad de ejemplo" : "Trazabilidad"}</p><h2 className="text-lg font-medium">Actividad reciente</h2>{resources.events ? <EventList items={resources.events.slice(0, 3)} /> : <p className="mt-4 text-sm leading-7">La bitácora de actividad aún no está disponible.</p>}<button type="button" className={`${control} mt-4 w-full`} onClick={() => navigate("activity")}>Consultar bitácora</button></section>
            </div>
          </div>}
          {section === "maps" && <div className="grid gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4"><label className="block max-w-md text-sm font-medium">{preview ? "Mapa de ejemplo" : "Mapa guardado"}<select className={field} value={mapId} onChange={(event) => { setMapId(event.target.value); setAreaId(undefined); }}>{resources.maps.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><Link href="/mapa" className={control}>Abrir editor de mapas <span aria-hidden="true">↗</span></Link></div>
            {map ? <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]"><section className={card}><h2 className="text-lg font-medium">{map.name}</h2><p className="mt-2 mb-5 text-sm">{map.description}</p><MapPreview map={map} areas={areas} selected={areaId} onSelect={setAreaId} /><h3 className="mt-5 mb-3 text-sm font-medium">Selecciona un área</h3><div className="grid gap-2 sm:grid-cols-2">{areas.map((item, index) => <button key={item.id} type="button" aria-pressed={areaId === item.id} onClick={() => setAreaId(item.id)} className={`${control} flex items-center gap-3 text-left ${areaId === item.id ? "bg-mint font-semibold" : ""}`}><span className="font-mono text-xs">{String(index + 1).padStart(2, "0")}</span>{item.name}{areaId === item.id && <Icon name="check" />}</button>)}</div>{!areas.length && <Empty>{preview ? "Este mapa no tiene áreas de ejemplo." : "Este mapa no tiene áreas guardadas."}</Empty>}</section><section className={card} aria-label="Detalle del área" aria-live="polite">{area ? <><p className={small}>Área seleccionada · {preview ? "Ejemplo" : "Mapa guardado"}</p><h2 className="mt-3 text-xl font-medium">{area.name}</h2><div className="mt-4 grid items-start gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"><div>{area.imageSrc ? <img src={area.imageSrc} alt={`Imagen de ${area.name}`} className="max-h-56 w-full rounded-xl border border-forest/40 bg-sage object-cover" /> : <div className="flex min-h-32 items-center justify-center rounded-xl border border-dashed border-forest/40 bg-sage/50 px-3 py-6 text-center text-sm text-deep">Sin imagen del área</div>}</div><p className="whitespace-pre-wrap text-sm leading-7">{area.description || "Sin descripción."}</p></div><h3 className="mt-7 mb-3 text-sm font-semibold">Módulos vinculados</h3>{resources.modules ? <><div className="grid gap-2">{resources.modules.filter((item) => item.areaId === area.id).map((item) => <button type="button" key={item.id} className={`${control} text-left`} onClick={() => openModule(item.id)}>{item.title} <span aria-hidden="true">→</span></button>)}</div>{!resources.modules.some((item) => item.areaId === area.id) && <Empty>{preview ? "Esta área no tiene módulos de ejemplo." : "Esta área no tiene módulos vinculados."}</Empty>}</> : <p className="text-sm leading-7">Los módulos informativos aún no están disponibles.</p>}</> : <><Icon name="pin" /><h2 className="mt-4 text-lg font-medium">Cada espacio tiene un contexto</h2><p className="mt-3 text-sm leading-7">Selecciona un área del plano o de la lista para consultar su imagen, descripción y módulos informativos.</p></>}</section></div> : <Empty>{preview ? "No hay mapas de ejemplo disponibles." : <>Todavía no hay mapas guardados. <Link href="/mapa" className="font-semibold underline underline-offset-4">Crear tu primer mapa</Link></>}</Empty>}
          </div>}
          {section === "modules" && !resources.modules && <Unavailable title="Módulos informativos aún no disponibles">Aquí podrás crear y consultar el contenido informativo vinculado a cada área de tus mapas. Mientras tanto, puedes preparar tus espacios en el editor de mapas. <Link href="/mapa" className="font-semibold underline underline-offset-4">Abrir editor de mapas</Link></Unavailable>}
          {section === "modules" && resources.modules && <div className="grid gap-6">
            <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)_auto]"><label className="text-sm font-medium">Buscar módulos<input type="search" value={moduleQuery} onChange={(event) => { setModuleQuery(event.target.value); setModuleId(undefined); }} placeholder="Título del módulo" className={field} /></label><label className="text-sm font-medium">Estado del módulo<select value={moduleStatus} onChange={(event) => { setModuleStatus(event.target.value); setModuleId(undefined); }} className={field}>{["Todos", "Publicado", "Borrador"].map((status) => <option key={status}>{status}</option>)}</select></label><button type="button" className={control} onClick={() => { setModuleQuery(""); setModuleStatus("Todos"); }}>Limpiar filtros</button></div>
            <p role="status" className="text-xs">{modules.length} {preview ? "módulos de ejemplo encontrados" : "módulos encontrados"}</p>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]"><div className="grid gap-3">{modules.map((item) => <button type="button" key={item.id} aria-pressed={moduleId === item.id} onClick={() => setModuleId(item.id)} className={`${card} text-left transition-colors hover:bg-mint motion-reduce:transition-none ${moduleId === item.id ? "border-forest bg-mint" : ""}`}><span className="mb-3 inline-flex items-center gap-2 rounded-full border border-forest px-3 py-1 text-xs"><Icon name={item.status === "Publicado" ? "check" : "layers"} />{item.status}{preview ? " · Ejemplo" : ""}</span><h2 className="break-words text-lg font-medium">{item.title}</h2>{moduleId === item.id && <span className="mt-2 block text-xs font-semibold">Seleccionado</span>}<p className="mt-2 text-xs leading-6">{resources.areas.find((area) => area.id === item.areaId)?.name ?? "Área no disponible"}</p></button>)}{!modules.length && <Empty>No encontramos módulos con esos filtros. Usa Limpiar filtros para volver a verlos.</Empty>}</div><section className={card} aria-label="Detalle del módulo" aria-live="polite">{selectedModule ? <><p className={small}>{preview ? "Contenido de ejemplo" : "Contenido"}</p><h2 className="mt-3 break-words text-xl font-medium">{selectedModule.title}</h2><p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7">{selectedModule.content}</p></> : <><Icon name="layers" /><h2 className="mt-4 text-lg font-medium">Información con propósito</h2><p className="mt-3 text-sm leading-7">Abre un módulo para consultar su contenido. Esta vista es de solo lectura.</p></>}</section></div>
          </div>}
          {section === "activity" && !resources.events && <Unavailable title="Bitácora aún no disponible">Aquí podrás consultar quién creó, actualizó o consultó tus mapas y módulos, con fecha y hora. Esta sección se habilitará en una próxima versión.</Unavailable>}
          {section === "activity" && resources.events && <div className="grid gap-6"><div className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)_auto]"><label className="text-sm font-medium">Buscar entidad<input className={field} type="search" value={eventQuery} onChange={(event) => setEventQuery(event.target.value)} placeholder="Mapa o módulo" /></label><label className="text-sm font-medium">Acción<select className={field} value={eventAction} onChange={(event) => setEventAction(event.target.value)}>{["Todas", "Creación", "Actualización", "Consulta"].map((action) => <option key={action}>{action}</option>)}</select></label><button type="button" className={control} onClick={() => { setEventQuery(""); setEventAction("Todas"); }}>Limpiar filtros</button></div><section className={card}><h2 className="text-lg font-medium">{preview ? "Historial de ejemplo" : "Historial"}</h2><p className="mt-2 text-xs leading-6">Solo lectura · Horarios en UTC{preview ? " · Estos eventos no representan acciones de tu cuenta." : ""}</p><EventList items={events} /></section></div>}
          {section === "account" && <div className="grid items-start gap-6 xl:grid-cols-2"><section className={card}><p className={small}>{preview ? "Empresa ficticia" : "Empresa de tu sesión"}</p><div className="mt-6 flex flex-wrap items-center gap-4">{companyLogo}<h2 className="min-w-0 flex-1 basis-44 break-words text-2xl font-medium">{identity.company}</h2></div><p className="mt-6 flex items-start gap-2 break-words text-sm leading-7"><Icon name="pin" />{identity.location}</p></section><section className={card}><p className={small}>{preview ? "Cuenta ficticia" : "Cuenta de tu sesión"}</p><h2 className="mt-3 text-xl font-medium">Datos del administrador</h2><dl className="mt-6 grid gap-5">{[["Nombre", identity.name], ["Correo", identity.email], ["Rol", identity.role]].map(([label, value]) => <div key={label}><dt className="text-xs">{label}</dt><dd className="mt-2 break-all text-sm font-medium leading-6">{value}</dd></div>)}</dl><p className="mt-6 border-t border-forest/30 pt-4 text-xs leading-6">Vista de consulta. La edición de los datos de la empresa y la cuenta aún no está disponible.</p></section></div>}
        </motion.div>
        <footer className="mt-8 flex flex-wrap justify-between gap-3 border-t border-forest/30 pt-5 text-xs leading-6"><span>SCRE · Sistema modular</span><span>{preview ? "Consulta de recursos de ejemplo" : "Seguridad por diseño."}</span></footer>
      </main>
    </div>
  </div>;
}

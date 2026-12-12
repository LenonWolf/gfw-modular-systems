"use client";

import type { ReactNode, Ref, RefObject } from "react";
import { AnimatePresence, motion, useIsPresent, type Variants } from "motion/react";
import { Button, colors } from "@lenonwolf/scre-design-system";
import { Brand } from "@/components/onboarding/visuals";
import { panelStyles } from "./panel-shared";

export const sections = [
    { id: "overview", label: "Resumen", description: "Una perspectiva clara de tu organización." },
    { id: "maps", label: "Mapas y áreas", description: "Explora los espacios y la información que los conecta." },
    { id: "modules", label: "Módulos informativos", description: "La información correcta, en el lugar indicado." },
    { id: "activity", label: "Bitácora", description: "Consulta el historial de cambios de tus recursos." },
    { id: "account", label: "Empresa y cuenta", description: "El contexto de tu organización y tu cuenta." },
] as const;

export type Section = (typeof sections)[number]["id"];

export const sectionOrder = (id: Section) => sections.findIndex((item) => item.id === id);

// Transición vertical completa entre secciones: bajar en el menú sube el contenido actual
// y el nuevo entra desde abajo; subir hace lo contrario, a velocidad y opacidad constantes.
const sectionVariants: Variants = {
    enter: (direction: number) => ({ y: `${direction * 100}%`, opacity: 1 }),
    center: { y: "0%", opacity: 1, transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] } },
    exit: (direction: number) => ({
        y: `${direction * -100}%`,
        opacity: 1,
        transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
    }),
};

// Con movimiento reducido se monta sin AnimatePresence: el cambio es inmediato y sin animación.
export function SectionPresence({
    reduced,
    direction,
    children,
}: {
    reduced: boolean;
    direction: number;
    children: ReactNode;
}) {
    if (reduced) return children;
    return (
        <AnimatePresence mode="sync" initial={false} custom={direction}>
        {children}
        </AnimatePresence>
    );
}

// Contenedor animado de una sección. Mientras sale queda fuera del flujo, oculto para
// lectores de pantalla e inerte, así el teclado y las pruebas solo ven la sección activa.
export function SectionTransition({
    ref,
    direction,
    animateEntry,
    busy,
    reduced,
    children,
}: {
    ref?: Ref<HTMLDivElement>;
    direction: number;
    animateEntry: boolean;
    busy?: boolean;
    reduced: boolean;
    children: ReactNode;
}) {
    const isPresent = useIsPresent();
    const className = `absolute inset-0 flex flex-col overflow-y-auto bg-sage ${
        !reduced && !isPresent ? "pointer-events-none" : ""
    }`;

    if (reduced) {
        return (
        <div
            ref={ref}
            data-testid="panel-section"
            aria-busy={busy}
            style={{ opacity: 1, transform: "none" }}
            className={className}
        >
            {children}
        </div>
        );
    }

    return (
        <motion.div
        ref={ref}
        data-testid={isPresent ? "panel-section" : undefined}
        aria-hidden={isPresent ? undefined : true}
        inert={!isPresent}
        aria-busy={busy}
        custom={direction}
        variants={sectionVariants}
        initial={animateEntry ? "enter" : false}
        animate="center"
        exit="exit"
        className={className}
        >
        {children}
        </motion.div>
    );
}

// Excepción nativa: navegación entre vistas con aria-current dentro de <nav> (Tabs de la biblioteca usa role="tablist")
export function Navigation({
    mobile = false,
    section,
    navigate,
}: {
    mobile?: boolean;
    section: Section;
    navigate: (section: Section) => void;
}) {
    return (
        <nav
        aria-label={mobile ? "Secciones del panel móvil" : "Secciones del panel"}
        className="grid gap-2"
        >
        {sections.map((item) => (
            <button
            key={item.id}
            type="button"
            aria-current={section === item.id ? "page" : undefined}
            onClick={() => navigate(item.id)}
            className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm transition-colors focus-visible:outline-mint! motion-reduce:transition-none ${
                section === item.id
                ? "bg-mint font-semibold text-deep"
                : "text-mint hover:bg-forest"
            }`}
            >
            <span>{item.label}</span>
            {section === item.id && (
                <span className="ml-auto" aria-hidden="true">
                ↗
                </span>
            )}
            </button>
        ))}
        </nav>
    );
}

export function SidebarFooter({
    company,
    sessionAction,
}: {
    company: string;
    sessionAction: ReactNode;
}) {
    return (
        <div className="mt-auto border-t border-mint/30 pt-5">
        <p className="break-words text-sm font-medium">{company}</p>
        <p className="mt-2 text-xs leading-6">
            Sistema modular
            <br />
            Seguridad por diseño.
        </p>
        <div className="mt-5 text-sm">{sessionAction}</div>
        </div>
    );
}

export function PanelSidebar({
    company,
    sessionAction,
    section,
    navigate,
    preview,
}: {
    company: string;
    sessionAction: ReactNode;
    section: Section;
    navigate: (section: Section) => void;
    preview: boolean;
}) {
    return (
        <aside className="sticky top-0 hidden h-svh flex-col bg-deep p-6 text-mint lg:flex">
        <Brand
            inverse
            href={preview ? "/preview/panel" : "/panel"}
            label={
            preview
                ? "GFW Modular Systems, inicio de la demostración del panel"
                : "GFW Modular Systems, ir al panel"
            }
            onClick={() => navigate("overview")}
        />
        <p className={`${panelStyles.small} mt-12 mb-5 text-mint`}>Espacio de trabajo</p>
        <Navigation section={section} navigate={navigate} />
        <SidebarFooter company={company} sessionAction={sessionAction} />
        </aside>
    );
}

export function PanelHeader({
    menuButton,
    menu,
    preview,
}: {
    menuButton: RefObject<HTMLButtonElement | null>;
    menu: RefObject<HTMLDialogElement | null>;
    preview: boolean;
}) {
    return (
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-forest/30 px-5 py-4 sm:px-8 xl:px-12">
        <div className="flex min-w-0 items-center gap-3">
            <Button
            ref={menuButton}
            type="button"
            variant="secondary"
            className={`lg:hidden! ${panelStyles.dsFocus}`}
            aria-haspopup="dialog"
            onClick={() => menu.current?.showModal()}
            >
            Menú
            </Button>
            <p className="text-xs leading-6">
            <span className="font-medium">Panel de empresa</span>
            <br />
            <span>{preview ? "Vista de demostración" : "Sesión autenticada"}</span>
            </p>
        </div>
        </header>
    );
}

export function PanelMobileDrawer({
    menu,
    menuButton,
    section,
    navigate,
    company,
    sessionAction,
}: {
    menu: RefObject<HTMLDialogElement | null>;
    menuButton: RefObject<HTMLButtonElement | null>;
    section: Section;
    navigate: (section: Section) => void;
    company: string;
    sessionAction: ReactNode;
}) {
    return (
        <>
        {/* Excepción nativa: drawer lateral; el Modal de la biblioteca es un cuadro centrado de 480 px */}
        <dialog
            ref={menu}
            aria-labelledby="panel-menu-title"
            onClose={() => menuButton.current?.focus()}
            className="fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-[min(88vw,320px)] max-w-none border-0 bg-deep p-6 text-mint backdrop:bg-deep/70"
        >
            <div className="flex min-h-full flex-col">
            <div className="mb-8 flex items-center justify-between gap-3">
                <h2 id="panel-menu-title" className="font-medium">
                Navegación
                </h2>
                <Button
                type="button"
                variant="primary"
                onClick={() => menu.current?.close()}
                className="focus-visible:outline-mint!"
                style={{ border: `1px solid ${colors.primaryText}` }}
                >
                Cerrar
                </Button>
            </div>
            <Navigation mobile section={section} navigate={navigate} />
            <div className="mt-8 flex flex-1 flex-col">
                <SidebarFooter company={company} sessionAction={sessionAction} />
            </div>
            </div>
        </dialog>
        </>
    );
}
"use client";

import { memo, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { Alert, Button } from "@lenonwolf/scre-design-system";
import { Icon } from "@/components/onboarding/visuals";
import { esSesionExpirada } from "@/lib/client/http";
import { eventDate, type PanelEvent } from "./panel-data";

export const panelStyles = {
    control:
        "min-h-11 rounded-lg border border-forest bg-transparent px-4 py-2 text-sm text-deep transition-colors hover:bg-mint motion-reduce:transition-none",
    field:
        "mt-2 min-h-11 w-full min-w-0 rounded-lg border border-forest bg-sage px-3 py-2 text-sm text-deep",
    card: "min-w-0 rounded-2xl border border-forest/35 bg-mint/30 p-5 sm:p-6",
    small: "font-mono text-xs uppercase tracking-widest",
    // el Button del design system quita el outline en línea; este anillo #113323 (≥ 8:1 sobre tarjeta y alerta) lo repone
    dsFocus:
        "focus-visible:outline-solid! focus-visible:outline-2! focus-visible:outline-offset-2! focus-visible:outline-deep!",
} as const;

export function Empty({ children }: { children: ReactNode }) {
    return (
        <p
        role="status"
        className="rounded-xl border border-dashed border-forest p-6 text-sm leading-7"
        >
        {children}
        </p>
    );
}

export function Unavailable({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="rounded-2xl border border-dashed border-forest p-6 sm:p-8">
        <Icon name="layers" />
        <h2 className="mt-4 text-lg font-medium">{title}</h2>
        <p className="mt-3 max-w-prose text-sm leading-7">{children}</p>
        </section>
    );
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
export const EventItem = memo(function EventItem({
    event,
    zona,
}: {
    event: PanelEvent;
    zona: string;
}) {
    return (
        <li className="grid gap-2 py-4 sm:grid-cols-[1fr_auto]">
        <div className="min-w-0">
            <p className="break-words text-sm font-semibold">{event.entity}</p>
            <p className="mt-1 break-words text-xs leading-6">
            {event.action} · {event.actor}
            </p>
        </div>
        <time dateTime={event.timestamp} className="text-xs leading-6 sm:text-right">
            {eventDate(event.timestamp, zona)}
        </time>
        </li>
    );
});

export function EventList({ items }: { items: PanelEvent[] }) {
    const zona = useZonaHoraria();
    if (!items.length) {
        return <Empty>No hay actividad para esta consulta.</Empty>;
    }
    return (
        <ol className="divide-y divide-forest/25">
        {items.map((event) => (
            <EventItem key={event.id} event={event} zona={zona} />
        ))}
        </ol>
    );
}

// aviso común para fallos de una consulta; en 401 no tiene sentido reintentar
export function QueryErrorAlert({
    error,
    title,
    hasData,
    retrying,
    onRetry,
}: {
    error: unknown;
    title: string;
    hasData: boolean;
    retrying: boolean;
    onRetry: () => void;
}) {
    if (esSesionExpirada(error)) {
        return (
        <Alert variant="error" title="Tu sesión expiró" className="mb-6">
            Inicia sesión de nuevo para seguir consultando el panel.{" "}
            <Link href="/iniciar-sesion" className="font-semibold underline underline-offset-4">
            Iniciar sesión
            </Link>
        </Alert>
        );
    }
    return (
        <Alert variant="error" title={title} className="mb-6">
        {hasData ? "Se muestra la última información disponible. " : ""}
        Revisa tu conexión e inténtalo de nuevo.{" "}
        <Button
            type="button"
            variant="secondary"
            className={`mt-3 ${panelStyles.dsFocus}`}
            loading={retrying}
            onClick={onRetry}
        >
            Reintentar
        </Button>
        </Alert>
    );
}
"use client"; // Los error boundaries deben ser Client Components

import Link from "next/link";
import { RouteState, routePrimary, routeSecondary } from "@/components/ui/route-state";

// Nunca se muestra error.message: puede contener detalles internos del servidor.
export default function RouteError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <RouteState kind="error" title="Algo salió mal" description="No pudimos cargar esta página. Puede ser un fallo temporal del servicio. Inténtalo de nuevo y, si el problema continúa, vuelve más tarde.">
    <button type="button" className={routePrimary} onClick={() => retry()}>Reintentar</button>
    <Link href="/" className={routeSecondary}>Volver al inicio</Link>
  </RouteState>;
}

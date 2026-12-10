"use client"; // Los error boundaries deben ser Client Components

import Link from "next/link";
import { Button } from "@lenonwolf/scre-design-system";
import { RouteState, routeSecondary } from "@/components/ui/route-state";

// Nunca se muestra error.message: puede contener detalles internos del servidor.
export default function RouteError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <RouteState kind="error" title="Algo salió mal" description="No pudimos cargar esta página. Puede ser un fallo temporal del servicio. Inténtalo de nuevo y, si el problema continúa, vuelve más tarde.">
    <Button type="button" variant="primary" onClick={() => retry()}>Reintentar</Button>
    <Link href="/" className={routeSecondary}>Volver al inicio</Link>
  </RouteState>;
}

import type { Metadata } from "next";
import Link from "next/link";
import { RouteState, routePrimary, routeSecondary } from "@/components/ui/route-state";

export const metadata: Metadata = { title: "Página no encontrada" };

export default function NotFound() {
  return <RouteState kind="not-found" title="Esta página no existe" description="Es posible que el enlace esté incompleto o que la página se haya movido. Revisa la dirección o continúa desde el inicio o tu panel.">
    <Link href="/" className={routePrimary}>Volver al inicio</Link>
    <Link href="/panel" className={routeSecondary}>Ir al panel</Link>
  </RouteState>;
}

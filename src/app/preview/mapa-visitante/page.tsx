import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VisitorMapViewer } from "@/components/maps/visitor-map-viewer";
import { demoVisitorMap } from "./demo-map";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Visor de mapas para visitantes", robots: { index: false, follow: false } };

export default function VisitorMapPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <main id="main-content" className="mx-auto max-w-7xl px-4 py-8 text-deep sm:px-8">
    <p className="mb-3 font-mono text-xs uppercase tracking-widest">Vista de ejemplo</p>
    <h1 className="mb-3 text-3xl font-medium">Explora el recinto</h1>
    <p className="mb-6 text-sm leading-7">Mapa de demostración con datos ficticios. Selecciona un área para consultar su información.</p>
    <VisitorMapViewer map={demoVisitorMap} />
  </main>;
}

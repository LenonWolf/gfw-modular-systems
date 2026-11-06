import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompanyPanel } from "@/components/panel/company-panel";
import { demoResources, previewIdentity } from "@/components/panel/panel-data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Demostración del panel", robots: { index: false, follow: false } };

export default function PanelPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <CompanyPanel identity={previewIdentity} resources={demoResources} preview
    sessionAction={<Link href="/" className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-mint px-4 py-2 text-mint transition-colors hover:bg-mint hover:text-deep focus-visible:outline-mint! motion-reduce:transition-none">Volver al inicio</Link>}
    companyLogo={<span aria-label="Identidad de la organización de ejemplo" className="grid size-20 place-items-center rounded-xl bg-deep text-2xl text-mint">OE</span>} />;
}

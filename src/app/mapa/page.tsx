import type { Metadata } from "next";
import MapaClient from "./MapaClient";

export const metadata: Metadata = { title: "Editor de mapas" };

export default function MapaPage() {
  return (
    <main id="main-content" className="min-h-svh bg-sage text-deep">
      <MapaClient />
    </main>
  );
}

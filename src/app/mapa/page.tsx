import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { obtenerSesionValida } from "@/lib/server/session";
import MapaClient from "./MapaClient";

export const metadata: Metadata = { title: "Editor de mapas" };
export const dynamic = "force-dynamic";

export default async function MapaPage() {
  if (!(await obtenerSesionValida())) redirect("/log-in");

  return (
    <main id="main-content" className="min-h-svh bg-sage text-deep">
      <MapaClient />
    </main>
  );
}
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { obtenerSesionValida } from "@/lib/server/session";
import MapaClient from "./mapa-client";

export const metadata: Metadata = { title: "Editor de mapas" };
export const dynamic = "force-dynamic";

export default async function MapaPage() {
  const session = await obtenerSesionValida();
  if (!session?.user?.idEmp) redirect("/iniciar-sesion");

  return (
    <main id="main-content" className="min-h-svh bg-sage text-deep">
      <MapaClient owner={session.user.idEmp} />
    </main>
  );
}
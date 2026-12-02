import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { obtenerSesionValida } from "@/lib/server/session";
import { AreaInfoClient } from "./area-info-client";

export const metadata: Metadata = { title: "Información del área" };
export const dynamic = "force-dynamic";

export default async function AreaInfoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ mapa?: string | string[] }>;
}) {
  if (!(await obtenerSesionValida())) redirect("/iniciar-sesion");
  const { id } = await params;
  const query = await searchParams;
  const mapId = typeof query?.mapa === "string" ? query.mapa : undefined;

  return (
    <main id="main-content" className="min-h-svh bg-sage text-deep">
      <AreaInfoClient areaId={id} mapId={mapId} />
    </main>
  );
}
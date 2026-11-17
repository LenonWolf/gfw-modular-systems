import type { Metadata } from "next";
import { AreaInfoClient } from "./AreaInfoClient";

export const metadata: Metadata = { title: "Información del área" };

export default async function AreaInfoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ mapa?: string | string[] }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const mapId = typeof query?.mapa === "string" ? query.mapa : undefined;

  return (
    <main id="main-content" className="min-h-svh bg-sage text-deep">
      <AreaInfoClient areaId={id} mapId={mapId} />
    </main>
  );
}

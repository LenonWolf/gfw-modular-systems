import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { obtenerSesionValida } from "@/lib/server/session";
import { AreaInfoClient } from "./AreaInfoClient";

export const metadata: Metadata = { title: "Información del área" };
export const dynamic = "force-dynamic";

export default async function AreaInfoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!(await obtenerSesionValida())) redirect("/log-in");
  const { id } = await params;

  return (
    <main id="main-content" className="min-h-svh bg-sage text-deep">
      <AreaInfoClient areaId={id} />
    </main>
  );
}
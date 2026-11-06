import type { Metadata } from "next";
import { AreaInfoClient } from "./AreaInfoClient";

export const metadata: Metadata = { title: "Información del área" };

export default async function AreaInfoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <main id="main-content" className="min-h-svh bg-sage text-deep">
      <AreaInfoClient areaId={id} />
    </main>
  );
}

import type { Metadata } from "next";
import { AuthShell } from "@/components/onboarding/visuals";
import { ActivarCuentaForm } from "@/components/auth/activar-cuenta-form";

export const metadata: Metadata = { title: "Activar cuenta" };
export const dynamic = "force-dynamic";

export default async function ActivarCuentaPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";

  return (
    <AuthShell>
      <ActivarCuentaForm token={token} />
    </AuthShell>
  );
}

import { redirect } from "next/navigation";
import { obtenerSesionValida } from "@/lib/server/session";
import type { Metadata } from "next";
import { AuthShell } from "@/components/onboarding/visuals";
import { LoginForm } from "@/components/onboarding/forms";
export const metadata: Metadata = { title: "Iniciar sesión" };
export const dynamic = "force-dynamic";
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ recuperada?: string }>;
}) {
  if (await obtenerSesionValida()) redirect("/panel");
  const { recuperada } = await searchParams;
  return (
    <AuthShell>
      <LoginForm passwordReset={recuperada === "1"} />
    </AuthShell>
  );
}

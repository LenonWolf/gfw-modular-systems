import { redirect } from "next/navigation";
import { obtenerSesionValida } from "@/lib/server/session";
import type { Metadata } from "next";
import { AuthShell } from "@/components/onboarding/visuals";
import { RegistrationForm } from "@/components/onboarding/forms";
export const metadata: Metadata = { title: "Registrar empresa" };
export const dynamic = "force-dynamic";
export default async function RegistrationPage() {
  if (await obtenerSesionValida()) redirect("/panel");
  return (
    <AuthShell register>
      <RegistrationForm />
    </AuthShell>
  );
}

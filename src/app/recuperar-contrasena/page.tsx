import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { obtenerSesionValida } from "@/lib/server/session";
import { AuthShell } from "@/components/onboarding/visuals";
import { RequestForm } from "@/components/password-recovery/request-form";

export const metadata: Metadata = { title: "Recuperar contraseña" };
export const dynamic = "force-dynamic";

export default async function RecoveryRequestPage() {
  if (await obtenerSesionValida()) redirect("/panel");
  return (
    <AuthShell>
      <RequestForm />
    </AuthShell>
  );
}

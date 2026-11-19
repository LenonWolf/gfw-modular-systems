import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { obtenerSesionValida } from "@/lib/server/session";
import { leerCookieFlujo } from "@/lib/server/recovery-http";
import { AuthShell } from "@/components/onboarding/visuals";
import { VerifyCodeForm } from "@/components/password-recovery/verify-code-form";

export const metadata: Metadata = { title: "Verificar código" };
export const dynamic = "force-dynamic";

export default async function VerifyCodePage() {
  if (await obtenerSesionValida()) redirect("/panel");
  // sin un flujo activo no hay nada que verificar
  const flujo = await leerCookieFlujo();
  if (!flujo) redirect("/recuperar-contrasena");
  return (
    <AuthShell>
      <VerifyCodeForm maskedEmail={flujo.m} />
    </AuthShell>
  );
}

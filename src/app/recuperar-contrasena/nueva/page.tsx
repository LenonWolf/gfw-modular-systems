import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { obtenerSesionValida } from "@/lib/server/session";
import { leerCookieToken } from "@/lib/server/recovery-http";
import { AuthShell } from "@/components/onboarding/visuals";
import { NewPasswordForm } from "@/components/password-recovery/new-password-form";

export const metadata: Metadata = { title: "Nueva contraseña" };
export const dynamic = "force-dynamic";

export default async function NewPasswordPage() {
  if (await obtenerSesionValida()) redirect("/panel");
  // solo se llega aqui despues de verificar el codigo
  if (!(await leerCookieToken())) redirect("/recuperar-contrasena");
  return (
    <AuthShell>
      <NewPasswordForm />
    </AuthShell>
  );
}

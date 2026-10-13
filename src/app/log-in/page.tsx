import type { Metadata } from "next";
import { AuthShell } from "@/components/onboarding/visuals";
import { LoginForm } from "@/components/onboarding/forms";
export const metadata: Metadata = { title: "Iniciar sesión" };
export default function LoginPage() {
  return (
    <AuthShell>
      <LoginForm />
    </AuthShell>
  );
}

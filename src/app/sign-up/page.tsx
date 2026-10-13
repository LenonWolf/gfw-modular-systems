import type { Metadata } from "next";
import { AuthShell } from "@/components/onboarding/visuals";
import { RegistrationForm } from "@/components/onboarding/forms";
export const metadata: Metadata = { title: "Registrar empresa" };
export default function RegistrationPage() {
  return (
    <AuthShell register>
      <RegistrationForm />
    </AuthShell>
  );
}

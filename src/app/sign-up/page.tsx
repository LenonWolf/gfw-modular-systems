import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import type { Metadata } from "next";
import { AuthShell } from "@/components/onboarding/visuals";
import { RegistrationForm } from "@/components/onboarding/forms";
export const metadata: Metadata = { title: "Registrar empresa" };
export const dynamic = "force-dynamic";
export default async function RegistrationPage() {
  if (await getServerSession(authOptions)) redirect("/panel");
  return (
    <AuthShell register>
      <RegistrationForm />
    </AuthShell>
  );
}

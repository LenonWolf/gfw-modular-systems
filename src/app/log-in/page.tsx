import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import type { Metadata } from "next";
import { AuthShell } from "@/components/onboarding/visuals";
import { LoginForm } from "@/components/onboarding/forms";
export const metadata: Metadata = { title: "Iniciar sesión" };
export const dynamic = "force-dynamic";
export default async function LoginPage() {
  if (await getServerSession(authOptions)) redirect("/panel");
  return (
    <AuthShell>
      <LoginForm />
    </AuthShell>
  );
}

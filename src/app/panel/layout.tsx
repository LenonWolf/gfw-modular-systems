import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { SessionTimeoutGuard } from "@/components/auth/session-timeout-guard";
import { obtenerSesionValida } from "@/lib/server/session";

export default async function PanelLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await obtenerSesionValida();

  if (
    !session?.user?.email ||
    typeof session.expiraEn !== "number" ||
    typeof session.revalidableHasta !== "number"
  ) {
    redirect("/iniciar-sesion");
  }

  return (
    <SessionTimeoutGuard
      correo={session.user.email}
      expiraEn={session.expiraEn}
      revalidableHasta={session.revalidableHasta}
    >
      {children}
    </SessionTimeoutGuard>
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { authorizedAccount } from "@/lib/server/session";
import { AppError } from "@/lib/errors";
import { states } from "@/lib/contracts/onboarding";
import { Brand, Icon } from "@/components/onboarding/visuals";
import { CompanyLogo, LogoutButton } from "@/components/onboarding/session-actions";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Panel de empresa" };
export default async function PanelPage() {
  let account;
  try { account = await authorizedAccount(); }
  catch (error) {
    if (!(error instanceof AppError) || error.status !== 403) throw error;
    return <main id="main-content" className="mx-auto max-w-lg px-6 py-16"><h1 className="text-2xl">Acceso no disponible</h1><p className="my-5">Tu cuenta no tiene acceso a una empresa activa.</p><LogoutButton /></main>;
  }
  if (!account) redirect("/log-in");
  const { empresa } = account;
  const state = states.find((s) => s.id === empresa.estadoEmp);
  const municipality = state?.municipalities.find((m) => m.id === empresa.municipioEmp);
  return <div className="mx-auto min-h-svh max-w-6xl px-5 sm:px-8">
    <header
        className="flex flex-wrap items-center justify-between gap-5 border-b
        border-deep/20 py-6">
        <Brand /><LogoutButton />
    </header>
    <main id="main-content" className="py-10 sm:py-16"><span className="eyebrow">TU ESPACIO EN GFW</span><h1 className="mt-4 text-3xl tracking-tight sm:text-5xl">Bienvenido, {account.nombreAdmin}.</h1><p className="mt-4 max-w-xl text-sm leading-7">Tu sesión está activa. Este es el punto de partida de tu organización.</p>
      <div className="mt-10 grid gap-5 md:grid-cols-2"><section className="rounded-xl border border-forest/30 bg-mint/40 p-6 sm:p-8"><div className="flex flex-wrap items-center gap-5"><CompanyLogo name={empresa.razonSocial} available={Boolean(empresa.logo)} /><div className="min-w-0"><p className="eyebrow">EMPRESA</p><h2 className="mt-2 break-words text-2xl">{empresa.razonSocial}</h2></div></div><p className="mt-6 flex items-center gap-2 text-sm"><Icon name="pin" />{municipality?.name ?? "Municipio no disponible"}, {state?.name ?? "México"}</p></section>
      <section className="rounded-xl border border-forest/30 p-6 sm:p-8"><h2 className="text-xl">Tu cuenta</h2><dl className="mt-6 grid gap-4 text-sm"><div><dt className="text-xs">Nombre</dt><dd className="mt-1 break-words font-medium">{account.nombreAdmin}</dd></div><div><dt className="text-xs">Correo</dt><dd className="mt-1 break-all font-medium">{account.correoAdmin}</dd></div><div><dt className="text-xs">Rol</dt><dd className="mt-1 font-medium">{account.rolAdmin === "ADMIN_EMPRESA" ? "Administrador de empresa" : account.rolAdmin === "SUPERADMIN" ? "Superadministrador" : "Operador"}</dd></div></dl></section></div>
    </main><footer className="border-t border-deep/20 py-6 text-xs">GFW Modular Systems · Seguridad por diseño.</footer>
  </div>;
}

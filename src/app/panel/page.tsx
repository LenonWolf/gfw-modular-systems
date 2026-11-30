import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { authorizedAccount } from "@/lib/server/session";
import { AppError } from "@/lib/errors";
import { states } from "@/lib/contracts/onboarding";
import { CompanyPanel } from "@/components/panel/company-panel";
import { mapasDelPanel } from "@/lib/server/panel-mapas";
import { CompanyLogo, LogoutButton } from "@/components/onboarding/session-actions";
import { eventosDelPanel } from "@/lib/server/panel-bitacora";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Panel de empresa" };
export default async function PanelPage({ searchParams }: { searchParams?: Promise<{ mapa?: string | string[]; area?: string | string[] }> } = {}) {
  let account;
  try { account = await authorizedAccount(); }
  catch (error) {
    if (!(error instanceof AppError) || error.status !== 403) throw error;
    return <main id="main-content" className="mx-auto max-w-lg px-6 py-16"><h1 className="text-2xl">Acceso no disponible</h1><p className="my-5">Tu cuenta no tiene acceso a una empresa activa.</p><LogoutButton /></main>;
  }
  if (!account) redirect("/iniciar-sesion");
  const { empresa } = account;
  const state = states.find((s) => s.id === empresa.estadoEmp);
  const municipality = state?.municipalities.find((m) => m.id === empresa.municipioEmp);
  
  const [{ maps, areas }, events, query] = await Promise.all([
    mapasDelPanel(empresa.idEmp),
    eventosDelPanel(empresa.idEmp, 50),
    searchParams ?? Promise.resolve(undefined),
  ]);

  return <CompanyPanel identity={{
    company: empresa.razonSocial,
    location: `${municipality?.name ?? "Municipio no disponible"}, ${state?.name ?? "México"}`,
    name: account.nombreAdmin,
    email: account.correoAdmin,
    role: account.rolAdmin === "ADMIN_EMPRESA" ? "Administrador de empresa" : account.rolAdmin === "SUPERADMIN" ? "Superadministrador" : "Operador",
    roleCode: account.rolAdmin,
  }} canManageAdmins={account.rolAdmin === "ADMIN_EMPRESA" || account.rolAdmin === "SUPERADMIN"} resources={{ maps, areas, modules: null, events }} initialMapId={typeof query?.mapa === "string" ? query.mapa : undefined} initialAreaId={typeof query?.area === "string" ? query.area : undefined} sessionAction={<LogoutButton inverse />}
    companyLogo={<CompanyLogo name={empresa.razonSocial} available={Boolean(empresa.logo)} />} />;
}

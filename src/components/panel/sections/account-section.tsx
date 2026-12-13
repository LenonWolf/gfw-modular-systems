"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/onboarding/visuals";
import { AdminCrudSection } from "../admin-crud";
import type { PanelIdentity } from "../panel-data";
import { panelStyles } from "../panel-shared";

type AccountSectionProps = {
    identity: PanelIdentity;
    preview: boolean;
    companyLogo: ReactNode;
    canManageAdmins?: boolean;
};

export function AccountSection({
    identity,
    preview,
    companyLogo,
    canManageAdmins,
}: AccountSectionProps) {
    const details: [string, string][] = [
        ["Nombre", identity.name],
        ["Correo", identity.email],
        ["Rol", identity.role],
    ];

    return (
        <div className="grid gap-6">
        <div className="grid items-start gap-6 xl:grid-cols-2">
            <section className={panelStyles.card}>
            <p className={panelStyles.small}>
                {preview ? "Empresa ficticia" : "Empresa de tu sesión"}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
                {companyLogo}
                <h2 className="min-w-0 flex-1 basis-44 break-words text-2xl font-medium">
                {identity.company}
                </h2>
            </div>
            <p className="mt-6 flex items-start gap-2 break-words text-sm leading-7">
                <Icon name="pin" />
                {identity.location}
            </p>
            </section>

            <section className={panelStyles.card}>
            <p className={panelStyles.small}>
                {preview ? "Cuenta ficticia" : "Cuenta de tu sesión"}
            </p>
            <h2 className="mt-3 text-xl font-medium">Datos del administrador</h2>
            <dl className="mt-6 grid gap-5">
                {details.map(([label, value]) => (
                <div key={label}>
                    <dt className="text-xs">{label}</dt>
                    <dd className="mt-2 break-all text-sm font-medium leading-6">{value}</dd>
                </div>
                ))}
            </dl>
            <p className="mt-6 border-t border-forest/30 pt-4 text-xs leading-6">
                Vista de consulta. La edición de los datos de la empresa y la cuenta aún no está
                disponible.
            </p>
            </section>
        </div>

        <AdminCrudSection
            preview={preview}
            currentEmail={identity.email}
            currentRole={identity.roleCode}
            canManageInitial={canManageAdmins}
        />
        </div>
    );
}
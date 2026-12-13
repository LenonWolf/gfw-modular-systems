"use client";

import { memo } from "react";
import { Button } from "@lenonwolf/scre-design-system";
import { puedeGestionarRol, type RolAdministrador } from "@/lib/admin-roles";
import type { RolAsignable } from "@/lib/validation/administradores";
import type { PanelAdmin } from "../panel-data";
import { estaBloqueado, roleLabel } from "./admin-helpers";

export type AdminRowProps = {
    admin: PanelAdmin;
    currentAdminId?: string;
    currentEmail: string;
    currentRole: RolAdministrador;
    canManage: boolean;
    assignableRoles: RolAdministrador[];
    writesPending: boolean;
    updatingAdminId?: string;
    resendingAdminId?: string;
    onChangeRole: (admin: PanelAdmin, role: RolAsignable) => void;
    onUnlock: (admin: PanelAdmin) => void;
    onResendInvitation: (admin: PanelAdmin) => void;
    onDelete: (admin: PanelAdmin, trigger: HTMLButtonElement) => void;
};

export const AdminRow = memo(function AdminRow({
    admin,
    currentAdminId,
    currentEmail,
    currentRole,
    canManage,
    assignableRoles,
    writesPending,
    updatingAdminId,
    resendingAdminId,
    onChangeRole,
    onUnlock,
    onResendInvitation,
    onDelete,
}: AdminRowProps) {
    const isSelf =
        admin.idAdmin === currentAdminId ||
        admin.correoAdmin.toLowerCase() === currentEmail.toLowerCase();
    const isLocked = estaBloqueado(admin);
    const canModifyItem =
        canManage &&
        puedeGestionarRol(currentRole, admin.rolAdmin) &&
        !admin.esEncargado &&
        !isSelf;

    return (
        <li className="flex flex-wrap items-center justify-between gap-4 py-4">
        <div className="min-w-[220px] flex-1">
            <div className="flex flex-wrap items-center gap-2">
            <p className="break-words text-sm font-semibold">{admin.nombreAdmin}</p>
            <span className="whitespace-nowrap rounded-full border border-forest px-2.5 py-0.5 text-xs">
                {roleLabel(admin.rolAdmin)}
            </span>
            {admin.esEncargado && (
                <span className="whitespace-nowrap rounded-full bg-deep px-2.5 py-0.5 text-xs text-mint">
                Titular
                </span>
            )}
            {admin.cuentaActivada === false && (
                <span className="whitespace-nowrap rounded-full border border-forest bg-mint px-2.5 py-0.5 text-xs font-medium">
                Invitación pendiente
                </span>
            )}
            {isSelf && (
                <span className="whitespace-nowrap rounded-full border border-forest bg-mint px-2.5 py-0.5 text-xs font-medium">
                Tu cuenta
                </span>
            )}
            {isLocked && (
                <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-deep bg-deep px-2.5 py-0.5 text-xs font-medium text-mint">
                Bloqueado temporalmente
                </span>
            )}
            </div>
            <p className="mt-1 break-all text-xs leading-6">{admin.correoAdmin}</p>
        </div>

        {canModifyItem && (
            <div className="flex flex-wrap items-center gap-2">
            {assignableRoles.length > 1 && (
                <select
                aria-label={`Cambiar rol de ${admin.nombreAdmin}`}
                disabled={writesPending}
                value={admin.rolAdmin}
                onChange={(event) =>
                    onChangeRole(admin, event.target.value as RolAsignable)
                }
                className="min-h-11 rounded-lg border border-forest bg-sage px-3 py-2 text-sm text-deep"
                >
                {assignableRoles.map((role) => (
                    <option key={role} value={role}>
                    {roleLabel(role)}
                    </option>
                ))}
                </select>
            )}
            {isLocked && (
                <Button
                type="button"
                variant="secondary"
                disabled={writesPending}
                onClick={() => onUnlock(admin)}
                className="motion-reduce:transition-none"
                aria-label={`Desbloquear a ${admin.nombreAdmin}`}
                >
                {updatingAdminId === admin.idAdmin
                    ? "Desbloqueando…"
                    : "Desbloquear"}
                </Button>
            )}
            {admin.cuentaActivada === false && (
                <Button
                type="button"
                variant="secondary"
                disabled={writesPending}
                loading={resendingAdminId === admin.idAdmin}
                onClick={() => onResendInvitation(admin)}
                className="motion-reduce:transition-none"
                aria-label={`Reenviar invitación a ${admin.nombreAdmin}`}
                >
                {resendingAdminId === admin.idAdmin
                    ? "Reenviando…"
                    : "Reenviar invitación"}
                </Button>
            )}
            <Button
                type="button"
                variant="secondary"
                disabled={writesPending}
                onClick={(event) => onDelete(admin, event.currentTarget)}
                className="motion-reduce:transition-none"
                style={{
                border: "1px solid var(--error-border)",
                color: "var(--error-text)",
                }}
                aria-label={`Eliminar a ${admin.nombreAdmin}`}
            >
                Eliminar
            </Button>
            </div>
        )}
        </li>
    );
});
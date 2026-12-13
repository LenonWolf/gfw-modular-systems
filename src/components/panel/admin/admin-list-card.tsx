"use client";

import type { RefObject } from "react";
import {
    Alert,
    Button,
    Card,
    Input,
    colors,
    spacing,
} from "@lenonwolf/scre-design-system";
import type { RolAdministrador } from "@/lib/admin-roles";
import type { RolAsignable } from "@/lib/validation/administradores";
import type { PanelAdmin } from "../panel-data";
import { adminStyles } from "./admin-helpers";
import { AdminRow } from "./admin-row";

export type AdminFilters = {
    query: string;
    role: string;
};

type AdminListCardProps = {
    listHeadingRef: RefObject<HTMLHeadingElement | null>;
    admins: PanelAdmin[];
    filteredAdmins: PanelAdmin[];
    filters: AdminFilters;
    onFiltersChange: (next: AdminFilters) => void;
    onClearFilters: () => void;
    isPending: boolean;
    isBusy: boolean;
    writesPending: boolean;
    loadError: string;
    onRefetch: () => void;
    operationError: string;
    onRetryOperation: () => void;
    onDismissOperationError: () => void;
    currentAdminId?: string;
    currentEmail: string;
    currentRole: RolAdministrador;
    canManage: boolean;
    assignableRoles: RolAdministrador[];
    updatingAdminId?: string;
    resendingAdminId?: string;
    onChangeRole: (admin: PanelAdmin, role: RolAsignable) => void;
    onUnlock: (admin: PanelAdmin) => void;
    onResendInvitation: (admin: PanelAdmin) => void;
    onDelete: (admin: PanelAdmin, trigger: HTMLButtonElement) => void;
};

export function AdminListCard({
    listHeadingRef,
    admins,
    filteredAdmins,
    filters,
    onFiltersChange,
    onClearFilters,
    isPending,
    isBusy,
    writesPending,
    loadError,
    onRefetch,
    operationError,
    onRetryOperation,
    onDismissOperationError,
    currentAdminId,
    currentEmail,
    currentRole,
    canManage,
    assignableRoles,
    updatingAdminId,
    resendingAdminId,
    onChangeRole,
    onUnlock,
    onResendInvitation,
    onDelete,
}: AdminListCardProps) {
    const hasActiveFilters =
        filters.query.trim().length > 0 || filters.role !== "Todos";

    return (
        <Card
        className="min-w-0"
        aria-labelledby="admin-list-heading"
        aria-busy={isBusy}
        style={{ padding: spacing.lg, borderColor: colors.borderSubtle }}
        >
        <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
            <p className={adminStyles.small}>Gestión de accesos</p>
            <h2
                id="admin-list-heading"
                ref={listHeadingRef}
                tabIndex={-1}
                className="mt-2 w-fit text-xl font-medium"
            >
                Administradores y operadores
            </h2>
            </div>
            <span className="rounded-full border border-forest px-3 py-1 text-xs">
            {admins.length} {admins.length === 1 ? "integrante" : "integrantes"}
            </span>
        </div>

        <div className="mt-5 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(150px,210px)_auto]">
            <Input
            label="Buscar integrante"
            type="search"
            value={filters.query}
            onChange={(e) => onFiltersChange({ ...filters, query: e.target.value })}
            placeholder="Nombre o correo"
            className="w-full min-w-0"
            />
            <label className="text-sm font-medium">
            Filtrar por rol
            <select
                value={filters.role}
                onChange={(e) => onFiltersChange({ ...filters, role: e.target.value })}
                className={adminStyles.field}
            >
                <option value="Todos">Todos los roles</option>
                <option value="ADMIN_EMPRESA">Administrador de empresa</option>
                <option value="OPERADOR">Operador</option>
            </select>
            </label>
            <Button
            type="button"
            variant="secondary"
            disabled={!hasActiveFilters}
            onClick={onClearFilters}
            className="motion-reduce:transition-none"
            // El deshabilitado de la biblioteca (#688F7D al 60 %) queda en 2.16:1; se conserva el texto
            // #113323 y el borde discontinuo marca el estado sin depender del color.
            style={{
                color: colors.text,
                opacity: 1,
                border: `1px ${hasActiveFilters ? "solid" : "dashed"} ${colors.border}`,
            }}
            >
            Limpiar filtros
            </Button>
        </div>

        {!isPending && (
            <p role="status" className="mt-3 text-xs">
            Mostrando {filteredAdmins.length} de {admins.length}{" "}
            {admins.length === 1 ? "integrante" : "integrantes"}
            </p>
        )}

        {loadError && (
            <div className="mt-4">
            <Alert variant="error">{loadError}</Alert>
            <Button
                type="button"
                variant="secondary"
                onClick={onRefetch}
                className="mt-3 motion-reduce:transition-none"
            >
                Reintentar carga
            </Button>
            </div>
        )}

        {operationError && (
            <Alert className="mt-4" variant="error">
            {operationError}{" "}
            <span className="mt-3 flex flex-wrap gap-2">
                <Button
                type="button"
                variant="secondary"
                disabled={writesPending}
                onClick={onRetryOperation}
                className="motion-reduce:transition-none"
                >
                Reintentar
                </Button>
                <Button
                type="button"
                variant="secondary"
                onClick={onDismissOperationError}
                className="motion-reduce:transition-none"
                >
                Cerrar aviso
                </Button>
            </span>
            </Alert>
        )}

        {isPending ? (
            <div
            role="status"
            aria-label="Cargando integrantes de la organización"
            data-testid="admins-skeleton"
            className="mt-5 divide-y divide-forest/25"
            >
            <span className="sr-only">Cargando integrantes de la organización…</span>
            {[1, 2, 3].map((row) => (
                <div
                key={row}
                aria-hidden="true"
                className="flex flex-wrap items-center justify-between gap-4 py-4 animate-pulse motion-reduce:animate-none"
                >
                <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                    <span className="h-4 w-36 rounded bg-forest/25" />
                    <span className="h-5 w-24 rounded-full bg-forest/20" />
                    </div>
                    <span className="block h-3 w-48 rounded bg-forest/20" />
                </div>
                <span className="h-11 w-28 rounded-lg bg-forest/20" />
                </div>
            ))}
            </div>
        ) : filteredAdmins.length ? (
            <ul
            className="mt-5 divide-y divide-forest/25"
            aria-label="Lista de cuentas de la empresa"
            >
            {filteredAdmins.map((admin) => (
                <AdminRow
                key={admin.idAdmin}
                admin={admin}
                currentAdminId={currentAdminId}
                currentEmail={currentEmail}
                currentRole={currentRole}
                canManage={canManage}
                assignableRoles={assignableRoles}
                writesPending={writesPending}
                updatingAdminId={updatingAdminId}
                resendingAdminId={resendingAdminId}
                onChangeRole={onChangeRole}
                onUnlock={onUnlock}
                onResendInvitation={onResendInvitation}
                onDelete={onDelete}
                />
            ))}
            </ul>
        ) : (
            <div
            role="status"
            className="mt-5 rounded-xl border border-dashed border-forest p-6 text-sm leading-7"
            >
            <p>No se encontraron cuentas con esos criterios de búsqueda.</p>
            {hasActiveFilters && (
                <Button
                type="button"
                variant="secondary"
                onClick={onClearFilters}
                className="mt-3 motion-reduce:transition-none"
                >
                Restablecer búsqueda y filtros
                </Button>
            )}
            </div>
        )}
        </Card>
    );
}
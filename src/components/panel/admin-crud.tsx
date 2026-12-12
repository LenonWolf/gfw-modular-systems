"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { showToast } from "@/components/ui/toast";
import { rolesInferiores, type RolAdministrador } from "@/lib/admin-roles";
import {
  AdminRequestError,
  type AdministradoresResponse,
} from "@/lib/client/administradores";
import type { RolAsignable } from "@/lib/validation/administradores";
import {
  useAdministradores,
  type CrearAdministradorVariables,
} from "@/hooks/use-administradores";
import type { PanelAdmin } from "./panel-data";
import { AdminCreateForm } from "./admin/admin-create-form";
import { AdminDeleteModal } from "./admin/admin-delete-modal";
import { roleLabel } from "./admin/admin-helpers";
import { AdminListCard, type AdminFilters } from "./admin/admin-list-card";

export { estaBloqueado, roleLabel } from "./admin/admin-helpers";

const INITIAL_FILTERS: AdminFilters = { query: "", role: "Todos" };

export function AdminCrudSection({
  preview = false,
  currentEmail,
  currentRole,
  canManageInitial,
  initialAdmins,
}: {
  preview?: boolean;
  currentEmail: string;
  currentRole: RolAdministrador;
  canManageInitial?: boolean;
  initialAdmins?: PanelAdmin[];
}) {
  const defaultCanManage =
    canManageInitial ??
    (currentRole === "ADMIN_EMPRESA" || currentRole === "SUPERADMIN");
  const assignableRoles = useMemo(
    () => rolesInferiores(currentRole),
    [currentRole],
  );

  const [filters, setFilters] = useState<AdminFilters>(INITIAL_FILTERS);
  const [targetToDelete, setTargetToDelete] = useState<PanelAdmin | null>(null);
  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const listHeadingRef = useRef<HTMLHeadingElement>(null);

  const selectAdministradores = useCallback(
    (data: AdministradoresResponse) => {
      const query = filters.query.trim().toLocaleLowerCase("es-MX");
      return {
        ...data,
        filteredAdmins: data.administradores.filter((admin) => {
          const matchesQuery =
            !query ||
            admin.nombreAdmin.toLocaleLowerCase("es-MX").includes(query) ||
            admin.correoAdmin.toLocaleLowerCase("es-MX").includes(query);
          const matchesRole =
            filters.role === "Todos" || admin.rolAdmin === filters.role;
          return matchesQuery && matchesRole;
        }),
      };
    },
    [filters.query, filters.role],
  );

  const {
    adminsQuery,
    writesPending,
    createAdminMutation,
    updateAdminMutation,
    deleteAdminMutation,
    resendInvitationMutation,
  } = useAdministradores({
    preview,
    initialAdmins,
    defaultCanManage,
    select: selectAdministradores,
    efectos: {
      crear: {
        alCompletar: (created) => {
          showToast({
            title: "Invitación enviada",
            description: `Invitación enviada a ${created.nombreAdmin}.`,
          });
        },
      },
      actualizar: {
        alCompletar: (updated, variables) => {
          showToast({
            title:
              variables.accion === "desbloquear"
                ? "Cuenta desbloqueada"
                : "Rol actualizado",
            description:
              variables.accion === "desbloquear"
                ? `Se restableció el acceso para ${updated.nombreAdmin}.`
                : `${updated.nombreAdmin} ahora es ${roleLabel(updated.rolAdmin)}.`,
          });
        },
      },
      eliminar: {
        alCompletar: (_result, admin) => {
          deleteTriggerRef.current = null;
          setTargetToDelete(null);
          listHeadingRef.current?.focus({ preventScroll: true });
          showToast({
            title: "Integrante eliminado",
            description: `Se revocó el acceso de ${admin.nombreAdmin}.`,
          });
        },
      },
      reenviar: {
        alFallar: (error) => {
          showToast({
            title:
              error instanceof AdminRequestError && error.status === 429
                ? "Espera antes de reenviar"
                : "No se pudo reenviar la invitación",
            description: error.message || "Inténtalo de nuevo más tarde.",
          });
        },
        alCompletar: (_result, admin) => {
          showToast({
            title: preview
              ? "Invitación de ejemplo reenviada"
              : "Invitación reenviada",
            description: preview
              ? `Se reenviaría una invitación a ${admin.nombreAdmin}.`
              : `Se envió una nueva invitación a ${admin.nombreAdmin}.`,
          });
        },
      },
    },
  });

  const admins = adminsQuery.data?.administradores ?? [];
  const filteredAdmins = adminsQuery.data?.filteredAdmins ?? [];
  const currentAdminId = adminsQuery.data?.currentAdminId;
  const canManage = adminsQuery.data?.canManage ?? defaultCanManage;
  const loadError = adminsQuery.isError ? adminsQuery.error.message : "";

  // los avisos de error salen del estado de las mutaciones, no de banderas aparte:
  // se muestra el de la operación más reciente y desaparece al reintentar o cerrar (reset)
  const latestOperation =
    resendInvitationMutation.submittedAt > updateAdminMutation.submittedAt
      ? resendInvitationMutation
      : updateAdminMutation;
  const operationError = latestOperation.isError
    ? latestOperation.error.message
    : "";
  const deleteError = deleteAdminMutation.isError
    ? deleteAdminMutation.error.message
    : "";

  const { reset: resetDelete } = deleteAdminMutation;
  const resendInvitation = resendInvitationMutation.mutate;
  const updateAdmin = updateAdminMutation.mutate;

  function retryOperation() {
    if (latestOperation === updateAdminMutation) {
      if (updateAdminMutation.variables) {
        updateAdminMutation.mutate(updateAdminMutation.variables);
      }
    } else if (resendInvitationMutation.variables) {
      resendInvitationMutation.mutate(resendInvitationMutation.variables);
    }
  }

  const openDeleteModal = useCallback(
    (admin: PanelAdmin, trigger: HTMLButtonElement) => {
      deleteTriggerRef.current = trigger;
      setTargetToDelete(admin);
      resetDelete();
    },
    [resetDelete],
  );

  function closeDeleteModal() {
    if (deleteAdminMutation.isPending) return;
    setTargetToDelete(null);
    resetDelete();
    const trigger = deleteTriggerRef.current;
    deleteTriggerRef.current = null;
    if (trigger && trigger.isConnected) {
      trigger.focus({ preventScroll: true });
    } else {
      listHeadingRef.current?.focus({ preventScroll: true });
    }
  }

  function handleConfirmDelete() {
    if (!targetToDelete || writesPending || !canManage) return;
    deleteAdminMutation.mutate(targetToDelete);
  }

  const handleCreate = useCallback(
    (
      variables: CrearAdministradorVariables,
      callbacks: {
        onSuccess: (created: PanelAdmin) => void;
        onError: (error: Error) => void;
      },
    ) => {
      createAdminMutation.mutate(variables, callbacks);
    },
    [createAdminMutation],
  );

  const handleResendInvitation = useCallback(
    (admin: PanelAdmin) => {
      if (writesPending || !canManage) return;
      resendInvitation(admin);
    },
    [canManage, resendInvitation, writesPending],
  );

  const handleUnlock = useCallback(
    (admin: PanelAdmin) => {
      if (writesPending || !canManage) return;
      updateAdmin({ idAdmin: admin.idAdmin, accion: "desbloquear" });
    },
    [canManage, updateAdmin, writesPending],
  );

  const handleChangeRole = useCallback(
    (admin: PanelAdmin, nuevoRol: RolAsignable) => {
      if (writesPending || !canManage || admin.rolAdmin === nuevoRol) return;
      updateAdmin({
        idAdmin: admin.idAdmin,
        accion: "cambiar_rol",
        rolAdmin: nuevoRol,
      });
    },
    [canManage, updateAdmin, writesPending],
  );

  return (
    <div className="mt-6 grid gap-6">
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <AdminListCard
          listHeadingRef={listHeadingRef}
          admins={admins}
          filteredAdmins={filteredAdmins}
          filters={filters}
          onFiltersChange={setFilters}
          onClearFilters={() => setFilters(INITIAL_FILTERS)}
          isPending={adminsQuery.isPending}
          isBusy={adminsQuery.isFetching || writesPending}
          writesPending={writesPending}
          loadError={loadError}
          onRefetch={() => void adminsQuery.refetch()}
          operationError={operationError}
          onRetryOperation={retryOperation}
          onDismissOperationError={() => latestOperation.reset()}
          currentAdminId={currentAdminId}
          currentEmail={currentEmail}
          currentRole={currentRole}
          canManage={canManage}
          assignableRoles={assignableRoles}
          updatingAdminId={
            updateAdminMutation.isPending
              ? updateAdminMutation.variables?.idAdmin
              : undefined
          }
          resendingAdminId={
            resendInvitationMutation.isPending
              ? resendInvitationMutation.variables?.idAdmin
              : undefined
          }
          onChangeRole={handleChangeRole}
          onUnlock={handleUnlock}
          onResendInvitation={handleResendInvitation}
          onDelete={openDeleteModal}
        />

        <AdminCreateForm
          preview={preview}
          canManage={canManage}
          hasLoadedData={Boolean(adminsQuery.data)}
          writesPending={writesPending}
          isCreating={createAdminMutation.isPending}
          admins={admins}
          assignableRoles={assignableRoles}
          onCreate={handleCreate}
        />
      </div>

      <AdminDeleteModal
        target={targetToDelete}
        isDeleting={deleteAdminMutation.isPending}
        error={deleteError}
        onClose={closeDeleteModal}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
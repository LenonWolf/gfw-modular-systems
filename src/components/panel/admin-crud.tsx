"use client";

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Icon } from "@/components/onboarding/visuals";
import { showToast } from "@/components/ui/toast";
import {
  validarCrearAdministrador,
  type CrearAdministradorInput,
  type RolAsignable,
} from "@/lib/validation/administradores";
import type { Errors } from "@/lib/contracts/onboarding";
import {
  puedeGestionarRol,
  rolesInferiores,
  type RolAdministrador,
} from "@/lib/admin-roles";
import { queryKeys } from "@/lib/query/query-keys";
import { demoAdmins, type PanelAdmin } from "./panel-data";

const control = "min-h-11 rounded-lg border border-forest bg-transparent px-4 py-2 text-sm text-deep transition-colors hover:bg-mint motion-reduce:transition-none";
const primaryButton = "min-h-11 rounded-lg border border-forest bg-forest px-5 py-2.5 text-sm font-medium text-mint transition-colors hover:bg-deep disabled:cursor-wait disabled:border-dashed disabled:bg-sage disabled:text-deep motion-reduce:transition-none";
const field = "mt-2 min-h-11 w-full min-w-0 rounded-lg border border-forest bg-sage px-3 py-2 text-sm text-deep";
const card = "min-w-0 rounded-2xl border border-forest/35 bg-mint/30 p-5 sm:p-6";
const small = "font-mono text-xs uppercase tracking-widest";

type AdministradoresResponse = {
  administradores: PanelAdmin[];
  currentAdminId?: string;
  canManage?: boolean;
};

type AdminMutationContext = {
  previous: AdministradoresResponse | undefined;
  optimisticId?: string;
};

type CrearAdministradorVariables = {
  datos: CrearAdministradorInput;
  optimisticId: string;
};

type ActualizarAdministradorVariables =
  | { idAdmin: string; accion: "desbloquear" }
  | { idAdmin: string; accion: "cambiar_rol"; rolAdmin: RolAsignable };

class AdminRequestError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
    this.name = "AdminRequestError";
  }
}

type AdminRowProps = {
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPanelAdmin(value: unknown): value is PanelAdmin {
  if (!isRecord(value)) return false;
  const validRole =
    value.rolAdmin === "SUPERADMIN" ||
    value.rolAdmin === "ADMIN_EMPRESA" ||
    value.rolAdmin === "OPERADOR";
  const validLockedUntil =
    value.bloqueadoHasta === undefined ||
    value.bloqueadoHasta === null ||
    typeof value.bloqueadoHasta === "string" ||
    value.bloqueadoHasta instanceof Date;
  return (
    typeof value.idAdmin === "string" &&
    typeof value.nombreAdmin === "string" &&
    typeof value.correoAdmin === "string" &&
    validRole &&
    typeof value.esEncargado === "boolean" &&
    (value.cuentaActivada === undefined ||
      typeof value.cuentaActivada === "boolean") &&
    (value.intentosFallidos === undefined ||
      typeof value.intentosFallidos === "number") &&
    validLockedUntil
  );
}

function apiErrorMessage(payload: unknown, fallback: string) {
  return isRecord(payload) && typeof payload.error === "string"
    ? payload.error
    : fallback;
}

async function readAdminResponse(
  url: string,
  init: RequestInit,
  fallback: string,
): Promise<unknown> {
  const response = await fetch(url, init);
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new AdminRequestError(
      apiErrorMessage(payload, fallback),
      response.status,
    );
  }
  return payload;
}

async function fetchAdministradores(): Promise<AdministradoresResponse> {
  const payload = await readAdminResponse(
    "/api/administradores",
    { method: "GET", headers: { Accept: "application/json" } },
    "No se pudo cargar el equipo de la empresa.",
  );
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.administradores) ||
    !payload.administradores.every(isPanelAdmin) ||
    typeof payload.currentAdminId !== "string" ||
    typeof payload.canManage !== "boolean"
  ) {
    throw new Error("La respuesta de administradores no tiene un formato válido.");
  }
  return {
    administradores: payload.administradores,
    currentAdminId: payload.currentAdminId,
    canManage: payload.canManage,
  };
}

async function readAdminMutation(
  url: string,
  init: RequestInit,
  fallback: string,
): Promise<PanelAdmin> {
  const payload = await readAdminResponse(url, init, fallback);
  if (!isRecord(payload) || !isPanelAdmin(payload.administrador)) {
    throw new Error("La respuesta del servidor no contiene un administrador válido.");
  }
  return payload.administrador;
}

export function roleLabel(rol: PanelAdmin["rolAdmin"]) {
  if (rol === "SUPERADMIN") return "Superadministrador";
  if (rol === "ADMIN_EMPRESA") return "Administrador de empresa";
  return "Operador";
}

export function estaBloqueado(admin: Pick<PanelAdmin, "bloqueadoHasta">, now = Date.now()) {
  if (!admin.bloqueadoHasta) return false;
  const ts = new Date(admin.bloqueadoHasta).getTime();
  return !Number.isNaN(ts) && ts > now;
}

const AdminRow = memo(function AdminRow({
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
            <button
              type="button"
              disabled={writesPending}
              onClick={() => onUnlock(admin)}
              className={control}
              aria-label={`Desbloquear a ${admin.nombreAdmin}`}
            >
              {updatingAdminId === admin.idAdmin
                ? "Desbloqueando…"
                : "Desbloquear"}
            </button>
          )}
          {admin.cuentaActivada === false && (
            <button
              type="button"
              disabled={writesPending}
              onClick={() => onResendInvitation(admin)}
              className={control}
              aria-label={`Reenviar invitación a ${admin.nombreAdmin}`}
            >
              {resendingAdminId === admin.idAdmin
                ? "Reenviando…"
                : "Reenviar invitación"}
            </button>
          )}
          <button
            type="button"
            disabled={writesPending}
            onClick={(event) => onDelete(admin, event.currentTarget)}
            className={control}
            aria-label={`Eliminar a ${admin.nombreAdmin}`}
          >
            Eliminar
          </button>
        </div>
      )}
    </li>
  );
});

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
  const queryClient = useQueryClient();
  const adminListKey = queryKeys.administradores.list();
  const adminMutationsKey = [
    ...queryKeys.administradores.all,
    "mutation",
  ] as const;
  const optimisticIdSequence = useRef(0);

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("Todos");

  const [nombreAdmin, setNombreAdmin] = useState("");
  const [correoAdmin, setCorreoAdmin] = useState("");
  const [rolAdmin, setRolAdmin] = useState<RolAsignable>("OPERADOR");
  const [formErrors, setFormErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [operationError, setOperationError] = useState("");
  const [targetToDelete, setTargetToDelete] = useState<PanelAdmin | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const confirmDialog = useRef<HTMLDialogElement>(null);
  const cancelDeleteButton = useRef<HTMLButtonElement>(null);
  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const listHeadingRef = useRef<HTMLHeadingElement>(null);

  const selectAdministradores = useCallback(
    (data: AdministradoresResponse) => {
      const query = searchQuery.trim().toLocaleLowerCase("es-MX");
      return {
        ...data,
        filteredAdmins: data.administradores.filter((admin) => {
          const matchesQuery =
            !query ||
            admin.nombreAdmin.toLocaleLowerCase("es-MX").includes(query) ||
            admin.correoAdmin.toLocaleLowerCase("es-MX").includes(query);
          const matchesRole =
            roleFilter === "Todos" || admin.rolAdmin === roleFilter;
          return matchesQuery && matchesRole;
        }),
      };
    },
    [roleFilter, searchQuery],
  );

  const adminsQuery = useQuery({
    queryKey: adminListKey,
    queryFn: fetchAdministradores,
    enabled: !preview && initialAdmins === undefined,
    initialData:
      preview || initialAdmins !== undefined
        ? {
            administradores: initialAdmins ?? demoAdmins,
            currentAdminId: preview ? demoAdmins[0]?.idAdmin : undefined,
            canManage: defaultCanManage,
          }
        : undefined,
    select: selectAdministradores,
  });
  const admins = adminsQuery.data?.administradores ?? [];
  const filteredAdmins = adminsQuery.data?.filteredAdmins ?? [];
  const currentAdminId = adminsQuery.data?.currentAdminId;
  const canManage = adminsQuery.data?.canManage ?? defaultCanManage;
  const writesPending = useIsMutating({ mutationKey: adminMutationsKey }) > 0;
  const loadError = adminsQuery.isError
    ? adminsQuery.error.message
    : "";

  const createAdminMutation = useMutation<
    PanelAdmin,
    Error,
    CrearAdministradorVariables,
    AdminMutationContext
  >({
    mutationKey: [...adminMutationsKey, "create"],
    mutationFn: async ({ datos, optimisticId }) => {
      if (preview) {
        return {
          ...datos,
          idAdmin: optimisticId,
          esEncargado: false,
          cuentaActivada: false,
        };
      }
      return readAdminMutation(
        "/api/administradores",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(datos),
        },
        "No se pudo registrar la cuenta.",
      );
    },
    onMutate: async ({ datos, optimisticId }) => {
      await queryClient.cancelQueries({ queryKey: adminListKey });
      const previous =
        queryClient.getQueryData<AdministradoresResponse>(adminListKey);
      if (previous) {
        const optimisticAdmin: PanelAdmin = {
          ...datos,
          idAdmin: optimisticId,
          esEncargado: false,
          cuentaActivada: false,
        };
        queryClient.setQueryData<AdministradoresResponse>(adminListKey, {
          ...previous,
          administradores: [...previous.administradores, optimisticAdmin],
        });
      }
      setSubmitError("");
      setSubmitSuccess("");
      return { previous, optimisticId };
    },
    onError: (error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(adminListKey, context.previous);
      }
      setSubmitError(error.message);
    },
    onSuccess: (created, _variables, context) => {
      queryClient.setQueryData<AdministradoresResponse>(
        adminListKey,
        (current) => {
          if (!current) return current;
          const withoutOptimistic = current.administradores.filter(
            (admin) =>
              admin.idAdmin !== context?.optimisticId &&
              admin.idAdmin !== created.idAdmin,
          );
          return {
            ...current,
            administradores: [...withoutOptimistic, created],
          };
        },
      );
      setNombreAdmin("");
      setCorreoAdmin("");
      setRolAdmin("OPERADOR");
      setSubmitSuccess(`Invitación enviada a ${created.nombreAdmin}.`);
      showToast({
        title: "Invitación enviada",
        description: `Invitación enviada a ${created.nombreAdmin}.`,
      });
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: adminListKey });
    },
  });

  const updateAdminMutation = useMutation<
    PanelAdmin,
    Error,
    ActualizarAdministradorVariables,
    AdminMutationContext
  >({
    mutationKey: [...adminMutationsKey, "update"],
    mutationFn: async (variables) => {
      if (preview) {
        const optimisticAdmin = queryClient
          .getQueryData<AdministradoresResponse>(adminListKey)
          ?.administradores.find((admin) => admin.idAdmin === variables.idAdmin);
        if (!optimisticAdmin) {
          throw new Error("No se encontró el integrante de ejemplo.");
        }
        return optimisticAdmin;
      }
      const body =
        variables.accion === "desbloquear"
          ? { accion: variables.accion }
          : { accion: variables.accion, rolAdmin: variables.rolAdmin };
      return readAdminMutation(
        `/api/administradores/${encodeURIComponent(variables.idAdmin)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(body),
        },
        variables.accion === "desbloquear"
          ? "No se pudo desbloquear la cuenta."
          : "No se pudo actualizar el rol.",
      );
    },
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: adminListKey });
      const previous =
        queryClient.getQueryData<AdministradoresResponse>(adminListKey);
      if (previous) {
        queryClient.setQueryData<AdministradoresResponse>(adminListKey, {
          ...previous,
          administradores: previous.administradores.map((admin) => {
            if (admin.idAdmin !== variables.idAdmin) return admin;
            return variables.accion === "desbloquear"
              ? { ...admin, intentosFallidos: 0, bloqueadoHasta: null }
              : { ...admin, rolAdmin: variables.rolAdmin };
          }),
        });
      }
      setOperationError("");
      return { previous };
    },
    onError: (error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(adminListKey, context.previous);
      }
      setOperationError(error.message);
    },
    onSuccess: (updated, variables) => {
      queryClient.setQueryData<AdministradoresResponse>(
        adminListKey,
        (current) => {
          if (!current) return current;
          return {
            ...current,
            administradores: current.administradores.map((admin) =>
              admin.idAdmin === updated.idAdmin
                ? { ...admin, ...updated }
                : admin,
            ),
          };
        },
      );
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
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: adminListKey });
    },
  });

  const deleteAdminMutation = useMutation<
    void,
    Error,
    PanelAdmin,
    AdminMutationContext
  >({
    mutationKey: [...adminMutationsKey, "delete"],
    mutationFn: async (admin) => {
      if (preview) return;
      const payload = await readAdminResponse(
        `/api/administradores/${encodeURIComponent(admin.idAdmin)}`,
        { method: "DELETE", headers: { Accept: "application/json" } },
        "No se pudo eliminar la cuenta.",
      );
      if (
        !isRecord(payload) ||
        payload.ok !== true ||
        payload.idAdmin !== admin.idAdmin
      ) {
        throw new Error("La respuesta del servidor no confirmó la eliminación.");
      }
    },
    onMutate: async (admin) => {
      await queryClient.cancelQueries({ queryKey: adminListKey });
      const previous =
        queryClient.getQueryData<AdministradoresResponse>(adminListKey);
      if (previous) {
        queryClient.setQueryData<AdministradoresResponse>(adminListKey, {
          ...previous,
          administradores: previous.administradores.filter(
            (item) => item.idAdmin !== admin.idAdmin,
          ),
        });
      }
      setDeleteError("");
      return { previous };
    },
    onError: (error, _admin, context) => {
      if (context?.previous) {
        queryClient.setQueryData(adminListKey, context.previous);
      }
      setDeleteError(error.message);
    },
    onSuccess: (_result, admin) => {
      deleteTriggerRef.current = null;
      confirmDialog.current?.close?.();
      setTargetToDelete(null);
      listHeadingRef.current?.focus({ preventScroll: true });
      showToast({
        title: "Integrante eliminado",
        description: `Se revocó el acceso de ${admin.nombreAdmin}.`,
      });
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: adminListKey });
    },
  });

  const resendInvitationMutation = useMutation<
    void,
    Error,
    PanelAdmin
  >({
    mutationKey: [...adminMutationsKey, "resend-invitation"],
    mutationFn: async (admin) => {
      if (preview) return;
      await readAdminResponse(
        `/api/administradores/${encodeURIComponent(admin.idAdmin)}/reenviar-invitacion`,
        { method: "POST", headers: { Accept: "application/json" } },
        "No se pudo reenviar la invitación.",
      );
    },
    onError: (error) => {
      setOperationError(error.message);
      showToast({
        title:
          error instanceof AdminRequestError && error.status === 429
            ? "Espera antes de reenviar"
            : "No se pudo reenviar la invitación",
        description:
          error.message || "Inténtalo de nuevo más tarde.",
      });
    },
    onSuccess: (_result, admin) => {
      showToast({
        title: preview
          ? "Invitación de ejemplo reenviada"
          : "Invitación reenviada",
        description: preview
          ? `Se reenviaría una invitación a ${admin.nombreAdmin}.`
          : `Se envió una nueva invitación a ${admin.nombreAdmin}.`,
      });
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: adminListKey });
    },
  });
  const resendInvitation = resendInvitationMutation.mutate;
  const updateAdmin = updateAdminMutation.mutate;

  useEffect(() => {
    if (!targetToDelete) return;
    cancelDeleteButton.current?.focus({ preventScroll: true });
  }, [targetToDelete]);

  const openDeleteModal = useCallback(
    (admin: PanelAdmin, trigger: HTMLButtonElement) => {
      deleteTriggerRef.current = trigger;
      setTargetToDelete(admin);
      setDeleteError("");
      confirmDialog.current?.showModal?.();
    },
    [],
  );

  function closeDeleteModal() {
    if (deleteAdminMutation.isPending) return;
    confirmDialog.current?.close?.();
    setTargetToDelete(null);
    setDeleteError("");
    const trigger = deleteTriggerRef.current;
    deleteTriggerRef.current = null;
    if (trigger && trigger.isConnected) {
      trigger.focus({ preventScroll: true });
    } else {
      listHeadingRef.current?.focus({ preventScroll: true });
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (writesPending || !canManage || !adminsQuery.data) return;
    setSubmitError("");
    setSubmitSuccess("");

    const validation = validarCrearAdministrador({
      nombreAdmin,
      correoAdmin,
      rolAdmin,
    });

    if (!validation.success || !validation.data) {
      setFormErrors(validation.errors);
      return;
    }

    setFormErrors({});

    if (preview) {
      const exists = admins.some(
        (item) =>
          item.correoAdmin.toLowerCase() ===
          validation.data!.correoAdmin.toLowerCase(),
      );
      if (exists) {
        setSubmitError("No se pudo completar la operación");
        return;
      }
    }

    const optimisticId = `optimistic-${Date.now()}-${++optimisticIdSequence.current}`;
    createAdminMutation.mutate({ datos: validation.data, optimisticId });
  }

  const handleResendInvitation = useCallback(
    (admin: PanelAdmin) => {
      if (writesPending || !canManage) return;
      resendInvitation(admin);
    },
    [canManage, resendInvitation, writesPending],
  );

  function handleConfirmDelete() {
    if (!targetToDelete || writesPending || !canManage) return;
    deleteAdminMutation.mutate(targetToDelete);
  }

  const handleUnlock = useCallback(
    (admin: PanelAdmin) => {
      if (writesPending || !canManage) return;
      updateAdmin({
        idAdmin: admin.idAdmin,
        accion: "desbloquear",
      });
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

  const hasActiveFilters = searchQuery.trim().length > 0 || roleFilter !== "Todos";

  function clearFilters() {
    setSearchQuery("");
    setRoleFilter("Todos");
  }

  return (
    <div className="mt-6 grid gap-6">
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section
          className={card}
          aria-labelledby="admin-list-heading"
          aria-busy={adminsQuery.isFetching || writesPending}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className={small}>Gestión de accesos</p>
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
            <label className="text-sm font-medium">
              Buscar integrante
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nombre o correo"
                className={field}
              />
            </label>
            <label className="text-sm font-medium">
              Filtrar por rol
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className={field}
              >
                <option value="Todos">Todos los roles</option>
                <option value="ADMIN_EMPRESA">Administrador de empresa</option>
                <option value="OPERADOR">Operador</option>
              </select>
            </label>
            <button
              type="button"
              disabled={!hasActiveFilters}
              onClick={clearFilters}
              className={`${control} disabled:opacity-50`}
            >
              Limpiar filtros
            </button>
          </div>

          {!adminsQuery.isPending && (
            <p role="status" className="mt-3 text-xs">
              Mostrando {filteredAdmins.length} de {admins.length}{" "}
              {admins.length === 1 ? "integrante" : "integrantes"}
            </p>
          )}

          {loadError && (
            <div className="mt-4 rounded-xl border border-forest bg-mint p-4 text-sm text-deep">
              <p role="alert">{loadError}</p>
              <button
                type="button"
                onClick={() => void adminsQuery.refetch()}
                className={`${control} mt-3`}
              >
                Reintentar carga
              </button>
            </div>
          )}
          {operationError && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-forest bg-mint p-4 text-sm text-deep"
            >
              {operationError}
            </p>
          )}

          {adminsQuery.isPending ? (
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
            <ul className="mt-5 divide-y divide-forest/25" aria-label="Lista de cuentas de la empresa">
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
              ))}
            </ul>
          ) : (
            <div role="status" className="mt-5 rounded-xl border border-dashed border-forest p-6 text-sm leading-7">
              <p>No se encontraron cuentas con esos criterios de búsqueda.</p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className={`${control} mt-3`}
                >
                  Restablecer búsqueda y filtros
                </button>
              )}
            </div>
          )}
        </section>

        <section className={card} aria-labelledby="admin-create-heading">
          <p className={small}>Alta de personal</p>
          <h2 id="admin-create-heading" className="mt-2 text-xl font-medium">
            Registrar nuevo integrante
          </h2>

          {!canManage ? (
            <p role="status" className="mt-4 rounded-xl border border-dashed border-forest p-5 text-sm leading-7">
              Tu cuenta tiene permisos de solo lectura. Solo un Administrador de empresa puede dar de alta o eliminar integrantes.
            </p>
          ) : (
            <form onSubmit={handleCreate} noValidate className="mt-5 grid gap-4">
              {submitError && (
                <p role="alert" className="rounded-xl border border-forest bg-mint p-3.5 text-sm font-medium text-deep">
                  {submitError}
                </p>
              )}
              {submitSuccess && (
                <p role="status" className="rounded-xl border border-forest bg-mint p-3.5 text-sm font-medium text-deep">
                  {submitSuccess}
                </p>
              )}

              <div>
                <label htmlFor="nuevo-admin-nombre" className="block text-sm font-medium">
                  Nombre completo
                </label>
                <input
                  id="nuevo-admin-nombre"
                  type="text"
                  value={nombreAdmin}
                  onChange={(e) => setNombreAdmin(e.target.value)}
                  aria-invalid={Boolean(formErrors.nombreAdmin)}
                  aria-describedby={formErrors.nombreAdmin ? "error-nuevo-admin-nombre" : undefined}
                  placeholder="Ej. Sofía Hernández"
                  className={field}
                />
                {formErrors.nombreAdmin && (
                  <p id="error-nuevo-admin-nombre" role="alert" className="mt-1.5 text-xs font-medium text-deep">
                    {formErrors.nombreAdmin}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="nuevo-admin-correo" className="block text-sm font-medium">
                  Correo electrónico
                </label>
                <input
                  id="nuevo-admin-correo"
                  type="email"
                  autoComplete="off"
                  value={correoAdmin}
                  onChange={(e) => setCorreoAdmin(e.target.value)}
                  aria-invalid={Boolean(formErrors.correoAdmin)}
                  aria-describedby={formErrors.correoAdmin ? "error-nuevo-admin-correo" : undefined}
                  placeholder="nombre@empresa.com"
                  className={field}
                />
                {formErrors.correoAdmin && (
                  <p id="error-nuevo-admin-correo" role="alert" className="mt-1.5 text-xs font-medium text-deep">
                    {formErrors.correoAdmin}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="nuevo-admin-rol" className="block text-sm font-medium">
                  Rol asignado
                </label>
                <select
                  id="nuevo-admin-rol"
                  value={rolAdmin}
                  onChange={(e) => setRolAdmin(e.target.value as RolAsignable)}
                  className={field}
                >
                  {assignableRoles.map((role) => (
                    <option key={role} value={role}>
                      {roleLabel(role)}
                    </option>
                  ))}
                </select>
                {formErrors.rolAdmin && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-deep">
                    {formErrors.rolAdmin}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={writesPending}
                className={primaryButton}
              >
                {createAdminMutation.isPending
                  ? "Enviando invitación…"
                  : "Registrar integrante"}
              </button>
            </form>
          )}
        </section>
      </div>

      <dialog
        ref={confirmDialog}
        open={Boolean(targetToDelete)}
        aria-labelledby="delete-admin-dialog-title"
        onClose={() => {
          if (!deleteAdminMutation.isPending) {
            setTargetToDelete(null);
            setDeleteError("");
            const trigger = deleteTriggerRef.current;
            deleteTriggerRef.current = null;
            if (trigger && trigger.isConnected) {
              trigger.focus({ preventScroll: true });
            } else {
              listHeadingRef.current?.focus({ preventScroll: true });
            }
          }
        }}
        className="m-auto max-w-md rounded-2xl border border-forest bg-sage p-6 text-deep backdrop:bg-deep/70"
      >
        {targetToDelete && (
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest">
              <Icon name="shield" />
              <span>Confirmar baja</span>
            </div>
            <h3 id="delete-admin-dialog-title" className="mt-3 text-xl font-medium">
              ¿Eliminar a {targetToDelete.nombreAdmin}?
            </h3>
            <p className="mt-3 text-sm leading-6">
              Esta acción revocará de inmediato el acceso de{" "}
              <strong className="break-all">{targetToDelete.correoAdmin}</strong> a la organización.
            </p>
            {deleteError && (
              <p role="alert" className="mt-4 rounded-xl border border-forest bg-mint p-3 text-xs font-medium text-deep">
                {deleteError}
              </p>
            )}
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                ref={cancelDeleteButton}
                type="button"
                disabled={deleteAdminMutation.isPending}
                onClick={closeDeleteModal}
                className={control}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleteAdminMutation.isPending}
                onClick={handleConfirmDelete}
                className={primaryButton}
              >
                {deleteAdminMutation.isPending
                  ? "Eliminando…"
                  : "Confirmar eliminación"}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}

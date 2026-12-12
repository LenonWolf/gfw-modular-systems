"use client";

import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { demoAdmins, type PanelAdmin } from "@/components/panel/panel-data";
import {
  actualizarAdministrador,
  crearAdministrador,
  eliminarAdministrador,
  fetchAdministradores,
  reenviarInvitacion,
  type ActualizarAdministradorVariables,
  type AdministradoresResponse,
} from "@/lib/client/administradores";
import { queryKeys } from "@/lib/query/query-keys";
import type { CrearAdministradorInput } from "@/lib/validation/administradores";

export type CrearAdministradorVariables = { datos: CrearAdministradorInput; optimisticId: string };
type AdminMutationContext = { previous: AdministradoresResponse | undefined; optimisticId?: string };

// efectos de interfaz (formularios, avisos, foco); la caché se maneja aquí dentro
type Efectos<TData, TVars> = {
  alIniciar?: (variables: TVars) => void;
  alFallar?: (error: Error, variables: TVars) => void;
  alCompletar?: (data: TData, variables: TVars) => void;
};

const adminListKey = queryKeys.administradores.list();
const adminMutationsKey = [...queryKeys.administradores.all, "mutation"] as const;

type Opciones<TSelect> = {
  preview?: boolean;
  initialAdmins?: PanelAdmin[];
  defaultCanManage: boolean;
  select: (data: AdministradoresResponse) => TSelect;
  efectos?: {
    crear?: Efectos<PanelAdmin, CrearAdministradorVariables>;
    actualizar?: Efectos<PanelAdmin, ActualizarAdministradorVariables>;
    eliminar?: Efectos<void, PanelAdmin>;
    reenviar?: Efectos<void, PanelAdmin>;
  };
};

export function useAdministradores<TSelect>({ preview = false, initialAdmins, defaultCanManage, select, efectos = {} }: Opciones<TSelect>) {
  const queryClient = useQueryClient();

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
    select,
  });
  const writesPending = useIsMutating({ mutationKey: adminMutationsKey }) > 0;

  async function snapshot() {
    await queryClient.cancelQueries({ queryKey: adminListKey });
    return queryClient.getQueryData<AdministradoresResponse>(adminListKey);
  }
  function rollback(context: AdminMutationContext | undefined) {
    if (context?.previous) queryClient.setQueryData(adminListKey, context.previous);
  }
  const invalidar = () => queryClient.invalidateQueries({ queryKey: adminListKey });

  const createAdminMutation = useMutation<PanelAdmin, Error, CrearAdministradorVariables, AdminMutationContext>({
    mutationKey: [...adminMutationsKey, "create"],
    mutationFn: async ({ datos, optimisticId }) => {
      if (preview) return { ...datos, idAdmin: optimisticId, esEncargado: false, cuentaActivada: false };
      return crearAdministrador(datos);
    },
    onMutate: async (variables) => {
      const { datos, optimisticId } = variables;
      const previous = await snapshot();
      if (previous) {
        const optimisticAdmin: PanelAdmin = { ...datos, idAdmin: optimisticId, esEncargado: false, cuentaActivada: false };
        queryClient.setQueryData<AdministradoresResponse>(adminListKey, {
          ...previous,
          administradores: [...previous.administradores, optimisticAdmin],
        });
      }
      efectos.crear?.alIniciar?.(variables);
      return { previous, optimisticId };
    },
    onError: (error, variables, context) => {
      rollback(context);
      efectos.crear?.alFallar?.(error, variables);
    },
    onSuccess: (created, variables, context) => {
      queryClient.setQueryData<AdministradoresResponse>(adminListKey, (current) => {
        if (!current) return current;
        const withoutOptimistic = current.administradores.filter(
          (admin) => admin.idAdmin !== context?.optimisticId && admin.idAdmin !== created.idAdmin,
        );
        return { ...current, administradores: [...withoutOptimistic, created] };
      });
      efectos.crear?.alCompletar?.(created, variables);
    },
    onSettled: invalidar,
  });

  const updateAdminMutation = useMutation<PanelAdmin, Error, ActualizarAdministradorVariables, AdminMutationContext>({
    mutationKey: [...adminMutationsKey, "update"],
    mutationFn: async (variables) => {
      if (preview) {
        const optimisticAdmin = queryClient
          .getQueryData<AdministradoresResponse>(adminListKey)
          ?.administradores.find((admin) => admin.idAdmin === variables.idAdmin);
        if (!optimisticAdmin) throw new Error("No se encontró el integrante de ejemplo.");
        return optimisticAdmin;
      }
      return actualizarAdministrador(variables);
    },
    onMutate: async (variables) => {
      const previous = await snapshot();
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
      efectos.actualizar?.alIniciar?.(variables);
      return { previous };
    },
    onError: (error, variables, context) => {
      rollback(context);
      efectos.actualizar?.alFallar?.(error, variables);
    },
    onSuccess: (updated, variables) => {
      queryClient.setQueryData<AdministradoresResponse>(adminListKey, (current) => {
        if (!current) return current;
        return {
          ...current,
          administradores: current.administradores.map((admin) =>
            admin.idAdmin === updated.idAdmin ? { ...admin, ...updated } : admin,
          ),
        };
      });
      efectos.actualizar?.alCompletar?.(updated, variables);
    },
    onSettled: invalidar,
  });

  const deleteAdminMutation = useMutation<void, Error, PanelAdmin, AdminMutationContext>({
    mutationKey: [...adminMutationsKey, "delete"],
    mutationFn: async (admin) => {
      if (preview) return;
      await eliminarAdministrador(admin.idAdmin);
    },
    onMutate: async (admin) => {
      const previous = await snapshot();
      if (previous) {
        queryClient.setQueryData<AdministradoresResponse>(adminListKey, {
          ...previous,
          administradores: previous.administradores.filter((item) => item.idAdmin !== admin.idAdmin),
        });
      }
      efectos.eliminar?.alIniciar?.(admin);
      return { previous };
    },
    onError: (error, admin, context) => {
      rollback(context);
      efectos.eliminar?.alFallar?.(error, admin);
    },
    onSuccess: (result, admin) => efectos.eliminar?.alCompletar?.(result, admin),
    onSettled: invalidar,
  });

  const resendInvitationMutation = useMutation<void, Error, PanelAdmin>({
    mutationKey: [...adminMutationsKey, "resend-invitation"],
    mutationFn: async (admin) => {
      if (preview) return;
      await reenviarInvitacion(admin.idAdmin);
    },
    onError: (error, admin) => efectos.reenviar?.alFallar?.(error, admin),
    onSuccess: (result, admin) => efectos.reenviar?.alCompletar?.(result, admin),
    onSettled: invalidar,
  });

  return { adminsQuery, writesPending, createAdminMutation, updateAdminMutation, deleteAdminMutation, resendInvitationMutation };
}

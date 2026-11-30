"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/onboarding/visuals";
import { PasswordStrength } from "@/components/onboarding/password-strength";
import { showToast } from "@/components/ui/toast";
import { validarCrearAdministrador, type RolAsignable } from "@/lib/validation/administradores";
import { comparable, type Errors } from "@/lib/contracts/onboarding";
import {
  puedeGestionarRol,
  rolesInferiores,
  type RolAdministrador,
} from "@/lib/admin-roles";
import { demoAdmins, type PanelAdmin } from "./panel-data";

const control = "min-h-11 rounded-lg border border-forest bg-transparent px-4 py-2 text-sm text-deep transition-colors hover:bg-mint motion-reduce:transition-none";
const primaryButton = "min-h-11 rounded-lg border border-forest bg-forest px-5 py-2.5 text-sm font-medium text-mint transition-colors hover:bg-deep disabled:cursor-wait disabled:border-dashed disabled:bg-sage disabled:text-deep motion-reduce:transition-none";
const field = "mt-2 min-h-11 w-full min-w-0 rounded-lg border border-forest bg-sage px-3 py-2 text-sm text-deep";
const card = "min-w-0 rounded-2xl border border-forest/35 bg-mint/30 p-5 sm:p-6";
const small = "font-mono text-xs uppercase tracking-widest";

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

const UPPERCASE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWERCASE_CHARS = "abcdefghijkmnopqrstuvwxyz";
const NUMBER_CHARS = "23456789";
const SYMBOL_CHARS = "!@#$%&*+-=?";
const ALL_PASSWORD_CHARS =
  UPPERCASE_CHARS + LOWERCASE_CHARS + NUMBER_CHARS + SYMBOL_CHARS;

function randomIndex(max: number): number {
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  return array[0]! % max;
}

export function generarContraseniaSegura(
  avoidValues: string[] = [],
  length = 16,
): string {
  const targetLength = Math.max(15, Math.min(length, 32));
  for (let attempt = 0; attempt < 5; attempt++) {
    const chars: string[] = [
      UPPERCASE_CHARS[randomIndex(UPPERCASE_CHARS.length)]!,
      LOWERCASE_CHARS[randomIndex(LOWERCASE_CHARS.length)]!,
      NUMBER_CHARS[randomIndex(NUMBER_CHARS.length)]!,
      SYMBOL_CHARS[randomIndex(SYMBOL_CHARS.length)]!,
    ];

    while (chars.length < targetLength) {
      chars.push(ALL_PASSWORD_CHARS[randomIndex(ALL_PASSWORD_CHARS.length)]!);
    }

    // Fisher-Yates shuffle con CSPRNG
    for (let i = chars.length - 1; i > 0; i--) {
      const j = randomIndex(i + 1);
      const temp = chars[i]!;
      chars[i] = chars[j]!;
      chars[j] = temp;
    }

    const candidate = chars.join("");
    const collides = avoidValues.some(
      (v) => v.trim() && comparable(v) === comparable(candidate),
    );
    if (!collides) return candidate;
  }
  return "GfwModular!2026#9";
}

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
  const assignableRoles = rolesInferiores(currentRole);

  const [admins, setAdmins] = useState<PanelAdmin[]>(
    initialAdmins ?? (preview ? demoAdmins : []),
  );
  const [currentAdminId, setCurrentAdminId] = useState<string | undefined>(
    preview ? demoAdmins[0]?.idAdmin : undefined,
  );
  const [canManage, setCanManage] = useState<boolean>(defaultCanManage);
  const [loading, setLoading] = useState<boolean>(!preview && !initialAdmins);
  const [loadError, setLoadError] = useState<string>("");

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("Todos");

  const [nombreAdmin, setNombreAdmin] = useState("");
  const [correoAdmin, setCorreoAdmin] = useState("");
  const [rolAdmin, setRolAdmin] = useState<RolAsignable>("OPERADOR");
  const [contrasenia, setContrasenia] = useState("");
  const [mostrarContrasenia, setMostrarContrasenia] = useState(false);
  const [formErrors, setFormErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [creating, setCreating] = useState(false);

  const [targetToDelete, setTargetToDelete] = useState<PanelAdmin | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [unlockingId, setUnlockingId] = useState<string | null>(null);
  const [changingRoleId, setChangingRoleId] = useState<string | null>(null);
  const confirmDialog = useRef<HTMLDialogElement>(null);
  const cancelDeleteButton = useRef<HTMLButtonElement>(null);
  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const listHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (preview || initialAdmins) return;
    let active = true;
    async function fetchAdmins() {
      setLoading(true);
      setLoadError("");
      try {
        const res = await fetch("/api/administradores", {
          method: "GET",
          headers: { Accept: "application/json" },
        });
        const payload = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) {
          setLoadError(payload.error ?? "No se pudo cargar el equipo de la empresa.");
          return;
        }
        if (Array.isArray(payload.administradores)) {
          setAdmins(payload.administradores);
        }
        if (typeof payload.currentAdminId === "string") {
          setCurrentAdminId(payload.currentAdminId);
        }
        if (typeof payload.canManage === "boolean") {
          setCanManage(payload.canManage);
        }
      } catch {
        if (active) {
          setLoadError("No se pudo conectar con el servidor para cargar los administradores.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void fetchAdmins();
    return () => {
      active = false;
    };
  }, [preview, initialAdmins]);

  const filteredAdmins = admins.filter((item) => {
    const q = searchQuery.trim().toLocaleLowerCase("es-MX");
    const matchesQuery =
      !q ||
      item.nombreAdmin.toLocaleLowerCase("es-MX").includes(q) ||
      item.correoAdmin.toLocaleLowerCase("es-MX").includes(q);
    const matchesRole = roleFilter === "Todos" || item.rolAdmin === roleFilter;
    return matchesQuery && matchesRole;
  });

  useEffect(() => {
    if (!targetToDelete) return;
    cancelDeleteButton.current?.focus({ preventScroll: true });
  }, [targetToDelete]);

  function openDeleteModal(admin: PanelAdmin, trigger?: HTMLButtonElement | null) {
    deleteTriggerRef.current = trigger ?? null;
    setTargetToDelete(admin);
    setDeleteError("");
    confirmDialog.current?.showModal?.();
  }

  function closeDeleteModal() {
    if (deleting) return;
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

  function handleGeneratePassword() {
    const nueva = generarContraseniaSegura([nombreAdmin, correoAdmin]);
    setContrasenia(nueva);
    setMostrarContrasenia(true);
    setFormErrors((prev) => {
      if (!prev.contrasenia) return prev;
      const copy = { ...prev };
      delete copy.contrasenia;
      return copy;
    });
  }

  async function handleCopyPassword() {
    if (!contrasenia) return;
    try {
      await navigator.clipboard.writeText(contrasenia);
      showToast({
        title: "Contraseña copiada",
        description: "La contraseña inicial se copió al portapapeles.",
      });
    } catch {
      showToast({
        title: "No se pudo copiar",
        description: "Copia la contraseña manualmente desde el campo.",
      });
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (creating || !canManage) return;
    setSubmitError("");
    setSubmitSuccess("");

    const validation = validarCrearAdministrador({
      nombreAdmin,
      correoAdmin,
      contrasenia,
      rolAdmin,
    });

    if (!validation.success || !validation.data) {
      setFormErrors(validation.errors);
      return;
    }

    setFormErrors({});

    if (preview) {
      const exists = admins.some(
        (item) => item.correoAdmin.toLowerCase() === validation.data!.correoAdmin.toLowerCase(),
      );
      if (exists) {
        setSubmitError("No se pudo completar la operación");
        return;
      }
      const nuevo: PanelAdmin = {
        idAdmin: `demo-${Date.now()}`,
        nombreAdmin: validation.data.nombreAdmin,
        correoAdmin: validation.data.correoAdmin,
        rolAdmin: validation.data.rolAdmin,
        esEncargado: false,
      };
      setAdmins((prev) => [...prev, nuevo]);
      setNombreAdmin("");
      setCorreoAdmin("");
      setContrasenia("");
      setRolAdmin("OPERADOR");
      setSubmitSuccess(`Cuenta creada para ${nuevo.nombreAdmin}.`);
      showToast({
        title: "Cuenta creada exitosamente",
        description: `Cuenta creada para ${nuevo.nombreAdmin}.`,
      });
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/administradores", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(validation.data),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(payload.error ?? "No se pudo registrar la cuenta.");
        return;
      }
      if (payload.administrador) {
        setAdmins((prev) => [...prev, payload.administrador as PanelAdmin]);
      }
      setNombreAdmin("");
      setCorreoAdmin("");
      setContrasenia("");
      setRolAdmin("OPERADOR");
      setSubmitSuccess(`Cuenta creada para ${validation.data.nombreAdmin}.`);
      showToast({
        title: "Cuenta creada exitosamente",
        description: `Cuenta creada para ${validation.data.nombreAdmin}.`,
      });
    } catch {
      setSubmitError("No pudimos confirmar el registro. Inténtalo de nuevo.");
    } finally {
      setCreating(false);
    }
  }

  async function handleConfirmDelete() {
    if (!targetToDelete || deleting || !canManage) return;
    setDeleteError("");

    if (preview) {
      const removedId = targetToDelete.idAdmin;
      const removedName = targetToDelete.nombreAdmin;
      setAdmins((prev) => prev.filter((item) => item.idAdmin !== removedId));
      deleteTriggerRef.current = null;
      confirmDialog.current?.close?.();
      setTargetToDelete(null);
      listHeadingRef.current?.focus({ preventScroll: true });
      showToast({
        title: "Integrante eliminado",
        description: `Se revocó el acceso de ${removedName}.`,
      });
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch(`/api/administradores/${encodeURIComponent(targetToDelete.idAdmin)}`, {
        method: "DELETE",
        headers: { Accept: "application/json" },
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(payload.error ?? "No se pudo eliminar la cuenta.");
        return;
      }
      const removedId = targetToDelete.idAdmin;
      const removedName = targetToDelete.nombreAdmin;
      setAdmins((prev) => prev.filter((item) => item.idAdmin !== removedId));
      deleteTriggerRef.current = null;
      confirmDialog.current?.close?.();
      setTargetToDelete(null);
      listHeadingRef.current?.focus({ preventScroll: true });
      showToast({
        title: "Integrante eliminado",
        description: `Se revocó el acceso de ${removedName}.`,
      });
    } catch {
      setDeleteError("Error de red al intentar eliminar la cuenta.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleUnlock(admin: PanelAdmin) {
    if (unlockingId || !canManage) return;
    setLoadError("");

    if (preview) {
      setAdmins((prev) =>
        prev.map((item) =>
          item.idAdmin === admin.idAdmin
            ? { ...item, intentosFallidos: 0, bloqueadoHasta: null }
            : item,
        ),
      );
      showToast({
        title: "Cuenta desbloqueada",
        description: `Se restableció el acceso para ${admin.nombreAdmin}.`,
      });
      return;
    }

    setUnlockingId(admin.idAdmin);
    try {
      const res = await fetch(`/api/administradores/${encodeURIComponent(admin.idAdmin)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ accion: "desbloquear" }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLoadError(payload.error ?? "No se pudo desbloquear la cuenta.");
        return;
      }
      setAdmins((prev) =>
        prev.map((item) =>
          item.idAdmin === admin.idAdmin
            ? (payload.administrador as PanelAdmin | undefined) ?? {
                ...item,
                intentosFallidos: 0,
                bloqueadoHasta: null,
              }
            : item,
        ),
      );
      showToast({
        title: "Cuenta desbloqueada",
        description: `Se restableció el acceso para ${admin.nombreAdmin}.`,
      });
    } catch {
      setLoadError("Error de red al intentar desbloquear la cuenta.");
    } finally {
      setUnlockingId(null);
    }
  }

  async function handleChangeRole(admin: PanelAdmin, nuevoRol: RolAsignable) {
    if (changingRoleId || !canManage || admin.rolAdmin === nuevoRol) return;
    setLoadError("");

    if (preview) {
      setAdmins((prev) =>
        prev.map((item) =>
          item.idAdmin === admin.idAdmin ? { ...item, rolAdmin: nuevoRol } : item,
        ),
      );
      showToast({
        title: "Rol actualizado",
        description: `${admin.nombreAdmin} ahora es ${roleLabel(nuevoRol)}.`,
      });
      return;
    }

    setChangingRoleId(admin.idAdmin);
    try {
      const res = await fetch(`/api/administradores/${encodeURIComponent(admin.idAdmin)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ accion: "cambiar_rol", rolAdmin: nuevoRol }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLoadError(payload.error ?? "No se pudo actualizar el rol.");
        return;
      }
      setAdmins((prev) =>
        prev.map((item) =>
          item.idAdmin === admin.idAdmin
            ? (payload.administrador as PanelAdmin | undefined) ?? {
                ...item,
                rolAdmin: nuevoRol,
              }
            : item,
        ),
      );
      showToast({
        title: "Rol actualizado",
        description: `${admin.nombreAdmin} ahora es ${roleLabel(nuevoRol)}.`,
      });
    } catch {
      setLoadError("Error de red al intentar actualizar el rol.");
    } finally {
      setChangingRoleId(null);
    }
  }

  const hasActiveFilters = searchQuery.trim().length > 0 || roleFilter !== "Todos";

  function clearFilters() {
    setSearchQuery("");
    setRoleFilter("Todos");
  }

  return (
    <div className="mt-6 grid gap-6">
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section className={card} aria-labelledby="admin-list-heading">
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

          {!loading && (
            <p role="status" className="mt-3 text-xs">
              Mostrando {filteredAdmins.length} de {admins.length}{" "}
              {admins.length === 1 ? "integrante" : "integrantes"}
            </p>
          )}

          {loadError && (
            <p role="alert" className="mt-4 rounded-xl border border-forest bg-mint p-4 text-sm text-deep">
              {loadError}
            </p>
          )}

          {loading ? (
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
              {filteredAdmins.map((item) => {
                const isSelf =
                  item.idAdmin === currentAdminId ||
                  item.correoAdmin.toLowerCase() === currentEmail.toLowerCase();
                const isLocked = estaBloqueado(item);
                const canModifyItem =
                  canManage &&
                  puedeGestionarRol(currentRole, item.rolAdmin) &&
                  !item.esEncargado &&
                  !isSelf;

                return (
                  <li
                    key={item.idAdmin}
                    className="flex flex-wrap items-center justify-between gap-4 py-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="break-words text-sm font-semibold">{item.nombreAdmin}</p>
                        <span className="rounded-full border border-forest px-2.5 py-0.5 text-xs">
                          {roleLabel(item.rolAdmin)}
                        </span>
                        {item.esEncargado && (
                          <span className="rounded-full bg-deep px-2.5 py-0.5 text-xs text-mint">
                            Titular
                          </span>
                        )}
                        {isSelf && (
                          <span className="rounded-full border border-forest bg-mint px-2.5 py-0.5 text-xs font-medium">
                            Tu cuenta
                          </span>
                        )}
                        {isLocked && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-deep bg-deep px-2.5 py-0.5 text-xs font-medium text-mint">
                            Bloqueado temporalmente
                          </span>
                        )}
                      </div>
                      <p className="mt-1 break-all text-xs leading-6">{item.correoAdmin}</p>
                    </div>

                    {canModifyItem && (
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Cambiar rol de ${item.nombreAdmin}`}
                          disabled={changingRoleId === item.idAdmin}
                          value={item.rolAdmin}
                          onChange={(e) =>
                            void handleChangeRole(item, e.target.value as RolAsignable)
                          }
                          className="min-h-11 rounded-lg border border-forest bg-sage px-3 py-2 text-sm text-deep"
                        >
                          {assignableRoles.map((role) => (
                            <option key={role} value={role}>
                              {roleLabel(role)}
                            </option>
                          ))}
                        </select>
                        {isLocked && (
                          <button
                            type="button"
                            disabled={unlockingId === item.idAdmin}
                            onClick={() => void handleUnlock(item)}
                            className={control}
                            aria-label={`Desbloquear a ${item.nombreAdmin}`}
                          >
                            {unlockingId === item.idAdmin ? "Desbloqueando…" : "Desbloquear"}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => openDeleteModal(item, e.currentTarget)}
                          className={control}
                          aria-label={`Eliminar a ${item.nombreAdmin}`}
                        >
                          Eliminar
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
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

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="nuevo-admin-contrasenia" className="block text-sm font-medium">
                    Contraseña inicial
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleGeneratePassword}
                      className="inline-flex min-h-9 items-center rounded-lg border border-forest bg-transparent px-3 py-1 text-xs font-medium text-deep transition-colors hover:bg-mint motion-reduce:transition-none"
                    >
                      Generar contraseña segura
                    </button>
                    {contrasenia && (
                      <button
                        type="button"
                        onClick={() => void handleCopyPassword()}
                        aria-label="Copiar contraseña inicial"
                        className="inline-flex min-h-9 items-center rounded-lg border border-forest bg-transparent px-3 py-1 text-xs font-medium text-deep transition-colors hover:bg-mint motion-reduce:transition-none"
                      >
                        Copiar
                      </button>
                    )}
                  </div>
                </div>
                <div className="relative">
                  <input
                    id="nuevo-admin-contrasenia"
                    type={mostrarContrasenia ? "text" : "password"}
                    autoComplete="new-password"
                    value={contrasenia}
                    onChange={(e) => setContrasenia(e.target.value)}
                    aria-invalid={Boolean(formErrors.contrasenia)}
                    aria-describedby={formErrors.contrasenia ? "error-nuevo-admin-contrasenia" : "password-strength"}
                    placeholder="Mínimo 15 caracteres"
                    className={`${field} pr-20`}
                  />
                  <button
                    type="button"
                    aria-label={
                      mostrarContrasenia
                        ? "Ocultar contraseña inicial"
                        : "Mostrar contraseña inicial"
                    }
                    aria-pressed={mostrarContrasenia}
                    onClick={() => setMostrarContrasenia((prev) => !prev)}
                    className="absolute right-1 top-2 min-h-11 min-w-16 rounded-lg bg-transparent px-2 text-xs font-medium text-deep underline underline-offset-4"
                  >
                    {mostrarContrasenia ? "Ocultar" : "Mostrar"}
                  </button>
                </div>
                {formErrors.contrasenia && (
                  <p id="error-nuevo-admin-contrasenia" role="alert" className="mt-1.5 text-xs font-medium text-deep">
                    {formErrors.contrasenia}
                  </p>
                )}
              </div>

              <PasswordStrength value={contrasenia} />

              <button type="submit" disabled={creating} className={primaryButton}>
                {creating ? "Registrando cuenta…" : "Registrar integrante"}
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
          if (!deleting) {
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
                disabled={deleting}
                onClick={closeDeleteModal}
                className={control}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className={primaryButton}
              >
                {deleting ? "Eliminando…" : "Confirmar eliminación"}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}

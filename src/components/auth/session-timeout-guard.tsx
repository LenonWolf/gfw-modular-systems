"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Button, Input } from "@lenonwolf/scre-design-system";
import { conservarFocoAlPulsar } from "@/components/ui/submit-button";
import { revalidarSesionSchema } from "@/lib/validation/onboarding";
import { useSessionTimeout } from "./use-session-timeout";

type SessionTimeoutGuardProps = {
  correo: string;
  expiraEn: number;
  revalidableHasta: number;
  children: ReactNode;
};

export function SessionTimeoutGuard({
  correo,
  expiraEn: initialExpiraEn,
  revalidableHasta: initialRevalidableHasta,
  children,
}: SessionTimeoutGuardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const { clearErrors, formState, handleSubmit, register, reset, setError } =
    useForm<
      z.input<typeof revalidarSesionSchema>,
      unknown,
      z.output<typeof revalidarSesionSchema>
    >({
      resolver: zodResolver(revalidarSesionSchema),
      defaultValues: { contraseniaAdmin: "" },
      mode: "onBlur",
      shouldFocusError: true,
    });

  const { modalOpen, pending, forceLogout, revalidate } = useSessionTimeout({
    correo,
    initialExpiraEn,
    initialRevalidableHasta,
    onRevalidated: () => reset({ contraseniaAdmin: "" }),
    onRevalidationError: (field, message) =>
      setError(field, { type: "server", message }),
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (modalOpen && !dialog.open) {
      dialog.showModal();
    } else if (!modalOpen && dialog.open) {
      dialog.close();
    }
  }, [modalOpen]);

  useEffect(() => {
    if (modalOpen) inputRef.current?.focus();
  }, [modalOpen]);

  const revalidationError =
    formState.errors.contraseniaAdmin?.message ??
    formState.errors.root?.server?.message;

  const handleRevalidate = handleSubmit(({ contraseniaAdmin }) => {
    clearErrors("root.server");
    revalidate(contraseniaAdmin);
  });

  const passwordRegistration = register("contraseniaAdmin", {
    onChange: () => clearErrors("root.server"),
  });

  return (
    <>
      <div inert={modalOpen}>{children}</div>

      {/* Excepción nativa: el aviso no debe descartarse y el Modal de la biblioteca siempre cierra con Escape y clic fuera */}
      <dialog
        ref={dialogRef}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(92vw,420px)] overflow-y-auto rounded-xl border border-forest bg-sage p-6 text-deep shadow-xl backdrop:bg-deep/60 backdrop:backdrop-blur-xs"
        aria-labelledby="session-timeout-title"
        aria-describedby="session-timeout-description"
        onCancel={(event) => event.preventDefault()}
        onClose={() => {
          if (modalOpen && !dialogRef.current?.open) {
            dialogRef.current?.showModal();
          }
        }}
      >
        <h2
          id="session-timeout-title"
          className="text-lg font-semibold tracking-tight"
        >
          Tu sesión ha expirado
        </h2>
        <p
          id="session-timeout-description"
          className="mt-2 text-sm leading-6 text-deep/80"
        >
          Por seguridad, las sesiones duran 30 minutos. Ingresa tu contraseña
          para continuar donde te quedaste.
        </p>

        <form
          noValidate
          onSubmit={handleRevalidate}
          className="mt-5 space-y-4"
          aria-busy={pending}
        >
          <div>
            <label
              htmlFor="revalidar-correo"
              className="block text-xs font-medium text-deep/80"
            >
              Cuenta actual
            </label>
            <Input
              id="revalidar-correo"
              type="email"
              autoComplete="username"
              value={correo}
              disabled
              readOnly
              className="mt-1"
            />
          </div>

          <div>
            <label
              htmlFor="revalidar-contrasenia"
              className="block text-xs font-medium text-deep"
            >
              Contraseña
            </label>
            <Input
              {...passwordRegistration}
              ref={(element) => {
                passwordRegistration.ref(element);
                inputRef.current = element;
              }}
              id="revalidar-contrasenia"
              type="password"
              autoComplete="current-password"
              disabled={pending}
              aria-invalid={revalidationError ? "true" : undefined}
              aria-describedby={
                revalidationError ? "revalidar-error" : undefined
              }
              error={Boolean(revalidationError)}
              className="mt-1"
            />
          </div>

          {revalidationError ? (
            <p
              id="revalidar-error"
              role="alert"
              className="text-xs font-medium text-error-text"
            >
              {revalidationError}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => void forceLogout()}
            >
              Cerrar sesión
            </Button>
            <Button
              type="submit"
              onMouseDown={conservarFocoAlPulsar}
              variant="primary"
              loading={pending}
            >
              {pending ? "Verificando..." : "Continuar sesión"}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
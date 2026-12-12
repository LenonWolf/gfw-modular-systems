"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Field } from "@/components/onboarding/forms";
import { PasswordStrength } from "@/components/onboarding/password-strength";
import { Button } from "@lenonwolf/scre-design-system";
import { submitButtonClass, submitButtonStyle, conservarFocoAlPulsar } from "@/components/ui/submit-button";
import { Icon } from "@/components/onboarding/visuals";
import { activarCuentaSchema } from "@/lib/contracts/invitacion";
import type { Errors } from "@/lib/contracts/onboarding";
import { SOPORTE_CORREO } from "@/lib/site-info";
import { verificarInvitacion } from "@/lib/client/invitaciones";
import { queryKeys } from "@/lib/query/query-keys";

type Estado = "loading" | "ready" | "invalid" | "error";

function responseError(payload: unknown, fallback: string) {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof payload.error === "string"
  ) {
    return payload.error;
  }
  return fallback;
}

export function ActivarCuentaForm({ token }: { token: string }) {
  const router = useRouter();
  const [activationToken] = useState(token);
  const form = useForm<
    z.input<typeof activarCuentaSchema>,
    unknown,
    z.output<typeof activarCuentaSchema>
  >({
    resolver: zodResolver(activarCuentaSchema),
    defaultValues: {
      token: activationToken,
      nuevaContrasenia: "",
      confirmarContrasenia: "",
    },
    mode: "onBlur",
    shouldFocusError: true,
  });
  const {
    clearErrors,
    control,
    formState,
    handleSubmit,
    reset,
    setError,
  } = form;
  const nuevaContrasenia =
    useWatch({ control, name: "nuevaContrasenia" }) ?? "";
  // lectura con TanStack Query: el token va en la clave y nunca se reintenta solo,
  // porque una invitación vencida no cambia al repetir la consulta
  const verificacionQuery = useQuery({
    queryKey: queryKeys.invitaciones.verificacion(activationToken),
    queryFn: ({ signal }) => verificarInvitacion(activationToken, signal),
    enabled: Boolean(activationToken),
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  const verificacion = verificacionQuery.data ?? null;
  const estado: Estado = !activationToken
    ? "invalid"
    : verificacionQuery.isPending || (verificacionQuery.isError && verificacionQuery.isFetching)
      ? "loading"
      : verificacionQuery.isError
        ? "error"
        : verificacion
          ? "ready"
          : "invalid";
  const errorVerificacion = verificacionQuery.error?.message ?? "";
  const activationMutation = useMutation({
    mutationFn: async (values: z.output<typeof activarCuentaSchema>) => {
      let response: Response;
      try {
        response = await fetch("/api/auth/activar-cuenta", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(values),
        });
      } catch {
        throw new Error(
          "No se pudo conectar con el servidor. Inténtalo de nuevo.",
        );
      }
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          responseError(
            payload,
            "No se pudo activar la cuenta. Inténtalo de nuevo.",
          ),
        );
      }
    },
    onSuccess: () => {
      reset({
        token: activationToken,
        nuevaContrasenia: "",
        confirmarContrasenia: "",
      });
      router.replace("/iniciar-sesion");
    },
    onError: (failure) => {
      setError("root.server", {
        type: "server",
        message:
          failure instanceof Error
            ? failure.message
            : "No se pudo conectar con el servidor. Inténtalo de nuevo.",
      });
    },
  });
  const enviando = activationMutation.isPending;
  const errores: Errors = {};
  for (const id of ["nuevaContrasenia", "confirmarContrasenia"] as const) {
    const message = formState.errors[id]?.message;
    if (typeof message === "string") errores[id] = message;
  }
  const errorEnvio = formState.errors.root?.server?.message;

  useEffect(() => {
    if (activationToken) {
      window.history.replaceState(null, "", "/activar-cuenta");
    }
  }, [activationToken]);


  const enviar = handleSubmit((values) => {
    clearErrors("root.server");
    activationMutation.mutate(values);
  });

  return (
    <>
      <div className="form-heading">
        <span className="eyebrow">INVITACIÓN A SCRE</span>
        <h1>
          Activa tu cuenta<span className="heading-dot">.</span>
        </h1>
        <p>
          {estado === "ready" && verificacion
            ? `Hola ${verificacion.nombreAdmin}, crea una contraseña para acceder a ${verificacion.empresa}.`
            : "Configura tu acceso personal a SCRE by GFW."}
        </p>
      </div>

      {estado === "loading" && (
        <p role="status" className="rounded-xl border border-forest bg-mint p-4 text-sm">
          Comprobando tu invitación…
        </p>
      )}

      {estado === "error" && (
        <div className="grid gap-4">
          <p role="alert" className="error-summary">
            {errorVerificacion}
          </p>
          <Button
            type="button"
            variant="primary"
            className={submitButtonClass}
            style={submitButtonStyle}
            loading={verificacionQuery.isFetching}
            onClick={() => void verificacionQuery.refetch()}
          >
            Volver a comprobar <Icon name="arrow" />
          </Button>
        </div>
      )}

      {estado === "invalid" && (
        <div className="grid gap-4">
          <p role="alert" className="error-summary">
            Esta invitación no es válida, ya venció o ya fue utilizada. Solicita una nueva
            invitación al administrador de tu empresa.
          </p>
          <p className="text-sm leading-6">
            ¿Necesitas ayuda? Escribe a{" "}
            <a className="font-semibold underline underline-offset-2" href={`mailto:${SOPORTE_CORREO}`}>
              {SOPORTE_CORREO}
            </a>
            .
          </p>
          <Link className="button submit-button" href="/iniciar-sesion">
            Ir a iniciar sesión <Icon name="arrow" />
          </Link>
        </div>
      )}

      {estado === "ready" && verificacion && (
        <form noValidate onSubmit={enviar} className="grid gap-4" aria-busy={enviando}>
          {errorEnvio && (
            <p role="alert" className="error-summary">
              {errorEnvio}
            </p>
          )}
          {Object.keys(errores).length > 0 && (
            <div className="error-summary" role="alert">
              <strong>Revisa los campos indicados.</strong>
              <ul>
                {Object.entries(errores).map(([name, message]) => (
                  <li key={name}>{message}</li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <Controller
              control={control}
              name="nuevaContrasenia"
              render={({ field, fieldState }) => (
                <Field
                  id="nuevaContrasenia"
                  type="password"
                  value={field.value}
                  onChange={(value) => {
                    field.onChange(value);
                    clearErrors("root.server");
                  }}
                  onBlur={field.onBlur}
                  inputRef={field.ref}
                  error={fieldState.error?.message}
                  autoComplete="new-password"
                  describedBy="password-strength"
                  disabled={enviando}
                />
              )}
            />
            <PasswordStrength value={nuevaContrasenia} />
          </div>

          <div>
            <Controller
              control={control}
              name="confirmarContrasenia"
              render={({ field, fieldState }) => (
                <Field
                  id="confirmarContrasenia"
                  type="password"
                  value={field.value}
                  onChange={(value) => {
                    field.onChange(value);
                    clearErrors("root.server");
                  }}
                  onBlur={field.onBlur}
                  inputRef={field.ref}
                  error={fieldState.error?.message}
                  autoComplete="new-password"
                  disabled={enviando}
                />
              )}
            />
          </div>

          <Button type="submit" onMouseDown={conservarFocoAlPulsar} variant="primary" className={submitButtonClass} style={submitButtonStyle} loading={enviando}>
            {enviando ? "Activando cuenta…" : "Activar cuenta"} <Icon name="arrow" />
          </Button>
          <p className="form-note">
            <Icon name="shield" />
            <span>El enlace es de un solo uso y vence en 24 horas.</span>
          </p>
        </form>
      )}
    </>
  );
}

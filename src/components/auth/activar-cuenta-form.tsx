"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Field } from "@/components/onboarding/forms";
import { PasswordStrength } from "@/components/onboarding/password-strength";
import { Icon } from "@/components/onboarding/visuals";
import { activarCuentaSchema } from "@/lib/contracts/invitacion";
import type { Errors } from "@/lib/contracts/onboarding";
import { SOPORTE_CORREO } from "@/lib/site-info";

type Verificacion = {
  nombreAdmin: string;
  empresa: string;
};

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
  const [estado, setEstado] = useState<Estado>(activationToken ? "loading" : "invalid");
  const [verificacion, setVerificacion] = useState<Verificacion | null>(null);
  const [errorVerificacion, setErrorVerificacion] = useState("");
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

  const verificar = useCallback(async () => {
    if (!activationToken) return;
    try {
      const response = await fetch(
        `/api/auth/activar-cuenta?token=${encodeURIComponent(activationToken)}`,
        { cache: "no-store", headers: { Accept: "application/json" } },
      );
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setErrorVerificacion(responseError(
          payload,
          "No se pudo comprobar el enlace. Inténtalo de nuevo.",
        ));
        setEstado("error");
        return;
      }
      setErrorVerificacion("");
      const data =
        typeof payload === "object" && payload !== null
          ? payload
          : null;
      if (
        data &&
        "valido" in data &&
        data.valido === true &&
        "nombreAdmin" in data &&
        typeof data.nombreAdmin === "string" &&
        "empresa" in data &&
        typeof data.empresa === "string"
      ) {
        setVerificacion({
          nombreAdmin: data.nombreAdmin,
          empresa: data.empresa,
        });
        setEstado("ready");
        return;
      }
      setEstado("invalid");
    } catch {
      setErrorVerificacion(
        "No se pudo comprobar el enlace. Revisa tu conexión e inténtalo de nuevo.",
      );
      setEstado("error");
    }
  }, [activationToken]);

  useEffect(() => {
    if (!activationToken) return;
    let active = true;
    const timer = window.setTimeout(() => {
      if (active) void verificar();
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [activationToken, verificar]);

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
          <button
            type="button"
            className="button submit-button"
            onClick={() => {
              setEstado("loading");
              setErrorVerificacion("");
              void verificar();
            }}
          >
            Volver a comprobar <Icon name="arrow" />
          </button>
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

          <button type="submit" className="button submit-button" disabled={enviando}>
            {enviando ? "Activando cuenta…" : "Activar cuenta"} <Icon name="arrow" />
          </button>
          <p className="form-note">
            <Icon name="shield" />
            <span>El enlace es de un solo uso y vence en 24 horas.</span>
          </p>
        </form>
      )}
    </>
  );
}

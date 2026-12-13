"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Errors } from "@/lib/contracts/onboarding";
import { nuevaContraseniaSchema } from "@/lib/contracts/password-recovery";
import { ErrorSummary, Field, useHydrated } from "@/components/onboarding/forms";
import { PasswordStrength } from "@/components/onboarding/password-strength";
import { Button } from "@lenonwolf/scre-design-system";
import { submitButtonClass, submitButtonStyle, conservarFocoAlPulsar } from "@/components/ui/submit-button";
import { Icon } from "@/components/onboarding/visuals";
import { RecoveryFailure, restablecer } from "@/lib/client/password-recovery";

// el contrato usa "contrasenia"; en pantalla el campo se llama nuevaContrasenia
const aCampos = (errores: Errors): Errors => {
  const { contrasenia, ...resto } = errores;
  return contrasenia ? { nuevaContrasenia: contrasenia, ...resto } : resto;
};

export function NewPasswordForm() {
  const hydrated = useHydrated();
  const router = useRouter();
  const form = useForm<
    z.input<typeof nuevaContraseniaSchema>,
    unknown,
    z.output<typeof nuevaContraseniaSchema>
  >({
    resolver: zodResolver(nuevaContraseniaSchema),
    defaultValues: { contrasenia: "", confirmarContrasenia: "" },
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
    setValue,
    trigger,
  } = form;
  // "no coinciden" depende de los dos campos: tras el primer envío, cambiar cualquiera de
  // los dos vuelve a validar la confirmación con los valores actuales
  const revalidarConfirmacion = () => {
    if (formState.isSubmitted) void trigger("confirmarContrasenia");
  };
  const nuevaContrasenia =
    useWatch({ control, name: "contrasenia" }) ?? "";
  const resetMutation = useMutation({
    mutationFn: ({
      contrasenia,
      confirmarContrasenia,
    }: z.output<typeof nuevaContraseniaSchema>) =>
      restablecer(contrasenia, confirmarContrasenia),
    onSuccess: () => {
      reset({ contrasenia: "", confirmarContrasenia: "" });
      router.replace("/iniciar-sesion?recuperada=1");
    },
    onError: (failure) => {
      const detalle = failure instanceof RecoveryFailure ? failure : null;
      if (detalle?.options.motivo) {
        // el codigo sigue vigente: se señala el campo para corregirlo sin repetir la verificacion
        setError(
          "contrasenia",
          { type: "server", message: detalle.message },
          { shouldFocus: true },
        );
      } else {
        setError("root.server", {
          type: "server",
          message:
            detalle?.message ??
            "El servicio no está disponible. Inténtalo más tarde.",
        });
      }
    },
    onSettled: (_data, error) => {
      if (error) {
        setValue("confirmarContrasenia", "", {
          shouldDirty: false,
          shouldValidate: false,
        });
      }
    },
  });
  const busy = resetMutation.isPending;
  // derivado del error de la mutación: se limpia solo al volver a enviar
  const reiniciar =
    resetMutation.error instanceof RecoveryFailure &&
    resetMutation.error.options.reiniciar === true;
  const requestError = formState.errors.root?.server?.message;
  const errors: Errors = {};
  const passwordError = formState.errors.contrasenia?.message;
  const confirmationError = formState.errors.confirmarContrasenia?.message;
  if (typeof passwordError === "string") errors.contrasenia = passwordError;
  if (typeof confirmationError === "string") {
    errors.confirmarContrasenia = confirmationError;
  }
  const displayErrors = aCampos(errors);
  const enviar = handleSubmit((values) => {
    if (!hydrated || resetMutation.isPending) return;
    clearErrors("root.server");
    resetMutation.mutate(values);
  });

  return (
    <>
      <div className="form-heading">
        <span className="eyebrow">NUEVA CONTRASEÑA</span>
        <h1>
          Crea tu contraseña<span className="heading-dot">.</span>
        </h1>
        <p>
          Tu identidad ya fue verificada. Elige una contraseña nueva; al guardarla se cerrarán tus
          sesiones abiertas.
        </p>
      </div>
      <form noValidate onSubmit={enviar} aria-busy={busy}>
        <fieldset disabled={!hydrated || busy} className="form-fields m-0 min-w-0 border-0 p-0">
          <legend className="sr-only">Nueva contraseña</legend>
          {requestError && (
            <p className="error-summary" role="alert">
              {requestError}{" "}
              {reiniciar && (
                <Link href="/recuperar-contrasena" className="font-semibold underline underline-offset-2">
                  Volver a empezar
                </Link>
              )}
            </p>
          )}
          {formState.isSubmitted && <ErrorSummary errors={displayErrors} />}
          <Controller
            control={control}
            name="contrasenia"
            render={({ field, fieldState }) => (
              <Field
                id="nuevaContrasenia"
                type="password"
                value={field.value}
                onChange={(value) => {
                  field.onChange(value);
                  clearErrors("contrasenia");
                  clearErrors("root.server");
                  revalidarConfirmacion();
                }}
                onBlur={field.onBlur}
                inputRef={field.ref}
                error={fieldState.error?.message}
                autoComplete="new-password"
                describedBy="password-strength nueva-contrasenia-requisito"
              />
            )}
          />
          <p id="nueva-contrasenia-requisito" className="mb-2 text-sm text-deep">
            Usa al menos 15 caracteres.
          </p>
          <PasswordStrength value={nuevaContrasenia} />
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
                  revalidarConfirmacion();
                }}
                onBlur={field.onBlur}
                inputRef={field.ref}
                error={fieldState.error?.message}
                autoComplete="new-password"
              />
            )}
          />
          <Button className={submitButtonClass} style={submitButtonStyle} type="submit" onMouseDown={conservarFocoAlPulsar} variant="primary" disabled={!hydrated} loading={busy}>
            {busy ? "Guardando…" : "Guardar contraseña"} <Icon name="arrow" />
          </Button>
        </fieldset>
      </form>
      <p className="form-note">
        <Icon name="shield" />
        <span>Usa una contraseña única que no hayas usado en otros sitios.</span>
      </p>
    </>
  );
}

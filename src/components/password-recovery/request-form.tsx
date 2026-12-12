"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { solicitarCorreoRecuperacionSchema } from "@/lib/contracts/password-recovery";
import { Field, useHydrated } from "@/components/onboarding/forms";
import { Button } from "@lenonwolf/scre-design-system";
import { submitButtonClass, submitButtonStyle, conservarFocoAlPulsar } from "@/components/ui/submit-button";
import { Icon } from "@/components/onboarding/visuals";
import { RecoveryFailure, solicitarCodigo } from "@/lib/client/password-recovery";

export function RequestForm() {
  const hydrated = useHydrated();
  const router = useRouter();
  const form = useForm<
    z.input<typeof solicitarCorreoRecuperacionSchema>,
    unknown,
    z.output<typeof solicitarCorreoRecuperacionSchema>
  >({
    resolver: zodResolver(solicitarCorreoRecuperacionSchema),
    defaultValues: { correoAdmin: "" },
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
  const requestMutation = useMutation({
    mutationFn: ({
      correoAdmin,
    }: z.output<typeof solicitarCorreoRecuperacionSchema>) =>
      solicitarCodigo(correoAdmin),
    onSuccess: () => {
      reset({ correoAdmin: "" });
      router.push("/recuperar-contrasena/verificar");
    },
    onError: (failure) => {
      setError("root.server", {
        type: "server",
        message:
          failure instanceof RecoveryFailure
            ? failure.message
            : "El servicio no está disponible. Inténtalo más tarde.",
      });
    },
  });
  const busy = requestMutation.isPending;
  const requestError = formState.errors.root?.server?.message;
  const enviar = handleSubmit((values) => {
    if (!hydrated || requestMutation.isPending) return;
    clearErrors("root.server");
    requestMutation.mutate(values);
  });

  return (
    <>
      <div className="form-heading">
        <span className="eyebrow">RECUPERAR ACCESO</span>
        <h1>
          ¿Olvidaste tu contraseña<span className="heading-dot">?</span>
        </h1>
        <p>
          Escribe el correo de tu cuenta de administrador y te enviaremos un código de 6 dígitos para
          crear una contraseña nueva.
        </p>
      </div>
      <form noValidate onSubmit={enviar} aria-busy={busy}>
        <fieldset disabled={!hydrated || busy} className="form-fields m-0 min-w-0 border-0 p-0">
          <legend className="sr-only">Recuperar contraseña</legend>
          {requestError && (
            <p className="error-summary" role="alert">
              {requestError}
            </p>
          )}
          <Controller
            control={control}
            name="correoAdmin"
            render={({ field, fieldState }) => (
              <Field
                id="correoRecuperacion"
                type="email"
                value={field.value}
                onChange={(value) => {
                  field.onChange(value);
                  clearErrors("root.server");
                }}
                onBlur={field.onBlur}
                inputRef={field.ref}
                error={fieldState.error?.message}
                placeholder="nombre@empresa.com"
                autoComplete="username"
              />
            )}
          />
          <Button className={submitButtonClass} style={submitButtonStyle} type="submit" onMouseDown={conservarFocoAlPulsar} variant="primary" disabled={!hydrated} loading={busy}>
            {busy ? "Enviando código…" : "Enviar código"} <Icon name="arrow" />
          </Button>
        </fieldset>
      </form>
      <p className="form-note">
        <Icon name="shield" />
        <span>Por seguridad, la respuesta es la misma aunque el correo no esté registrado.</span>
      </p>
      <p className="mt-3 text-center">
        <Link
          href="/iniciar-sesion"
          className="inline-flex min-h-11 items-center text-xs font-semibold underline underline-offset-4"
        >
          Volver a iniciar sesión
        </Link>
      </p>
    </>
  );
}

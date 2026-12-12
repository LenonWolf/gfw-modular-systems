"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { RefreshCwIcon } from "lucide-react";
import { Button, Card } from "@lenonwolf/scre-design-system";
import {
  conservarFocoAlPulsar,
  submitButtonStyle,
} from "@/components/ui/submit-button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { useHydrated } from "@/components/onboarding/forms";
import {
  CODIGO_LONGITUD,
  codigoSchema,
} from "@/lib/contracts/password-recovery";
import {
  RecoveryFailure,
  enviarCodigo,
  solicitarCodigo,
} from "@/lib/client/password-recovery";
import { SupportContact } from "./support-contact";
import { formatoTiempo, useResendCooldown } from "./use-resend-cooldown";

// a 360 px las 6 casillas deben caber dentro de la tarjeta: 40 px de ancho y 44 px desde 420 px
const clasesSlot =
  "*:data-[slot=input-otp-slot]:h-12 *:data-[slot=input-otp-slot]:w-10 *:data-[slot=input-otp-slot]:text-xl min-[420px]:*:data-[slot=input-otp-slot]:w-11";

export function VerifyCodeForm({ maskedEmail }: { maskedEmail: string }) {
  const hydrated = useHydrated();
  const router = useRouter();
  const botonReenviar = useRef<HTMLButtonElement>(null);
  const { espera, aviso, reiniciarEspera } = useResendCooldown();
  const [estadoCodigo, setEstadoCodigo] = useState({
    agotado: false,
    reiniciar: false,
  });

  const {
    clearErrors,
    control,
    formState,
    handleSubmit,
    reset,
    setError,
    setValue,
  } = useForm<z.infer<typeof codigoSchema>>({
    resolver: zodResolver(codigoSchema),
    defaultValues: { codigo: "" },
    mode: "onBlur",
    shouldFocusError: true,
  });

  const codigo = useWatch({ control, name: "codigo" }) ?? "";

  const verifyMutation = useMutation({
    mutationFn: ({ codigo }: z.infer<typeof codigoSchema>) =>
      enviarCodigo(codigo),
    onSuccess: () => {
      reset({ codigo: "" });
      router.replace("/recuperar-contrasena/nueva");
    },
    onError: (failure) => {
      const detalle = failure instanceof RecoveryFailure ? failure : null;
      const errorMessage =
        detalle?.message ??
        "El servicio no está disponible. Inténtalo más tarde.";
      const seAgoto = Boolean(detalle?.options.agotado);

      setEstadoCodigo((prev) => ({
        agotado: seAgoto ? true : prev.agotado,
        reiniciar: detalle?.options.reiniciar === true,
      }));
      if (seAgoto) {
        requestAnimationFrame(() => botonReenviar.current?.focus());
      }
      setValue("codigo", "", { shouldDirty: false, shouldValidate: false });
      setError(
        "codigo",
        { type: "server", message: errorMessage },
        { shouldFocus: !seAgoto },
      );
    },
  });

  const resendMutation = useMutation({
    mutationFn: () => solicitarCodigo(),
    onSuccess: () => {
      reset({ codigo: "" });
      setEstadoCodigo((prev) => ({ ...prev, agotado: false }));
      reiniciarEspera();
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

  const busy = verifyMutation.isPending;
  const reenviando = resendMutation.isPending;
  const codigoError = formState.errors.codigo?.message;
  const requestError = formState.errors.root?.server?.message;

  const verificar = handleSubmit((values) => {
    if (!hydrated || busy || estadoCodigo.agotado) return;
    clearErrors("root.server");
    verifyMutation.mutate(values);
  });

  function reenviar() {
    if (espera > 0 || reenviando) return;
    clearErrors("codigo");
    clearErrors("root.server");
    resendMutation.mutate();
  }

  return (
    <Card className="mx-auto w-full max-w-md">
      <form noValidate onSubmit={verificar} aria-busy={busy}>
        <header className="grid gap-2">
          <span className="eyebrow">VERIFICACIÓN</span>
          <h1 className="m-0 text-2xl font-medium tracking-tight">
            Verifica tu identidad
          </h1>
          <p className="text-sm leading-6 text-deep">
            Escribe el código de 6 dígitos que enviamos a{" "}
            <span className="font-semibold">{maskedEmail}</span>. Vence en 10
            minutos.
          </p>
          <Link
            href="/recuperar-contrasena"
            className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
          >
            Cambiar correo
          </Link>
        </header>

        <div className="mt-4">
          <Field>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <FieldLabel htmlFor="codigo-verificacion">
                Código de verificación
              </FieldLabel>
              <Button
                ref={botonReenviar}
                type="button"
                variant="secondary"
                style={{ minHeight: "44px", padding: "8px 12px", fontSize: "12px" }}
                disabled={!hydrated || espera > 0}
                loading={reenviando}
                onClick={reenviar}
              >
                <RefreshCwIcon aria-hidden="true" />
                {reenviando
                  ? "Reenviando…"
                  : espera > 0
                    ? `Reenviar en ${formatoTiempo(espera)}`
                    : "Reenviar código"}
              </Button>
            </div>

            <Controller
              control={control}
              name="codigo"
              render={({ field, fieldState }) => (
                <InputOTP
                  ref={field.ref}
                  id="codigo-verificacion"
                  name={field.name}
                  maxLength={CODIGO_LONGITUD}
                  pattern={REGEXP_ONLY_DIGITS}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={field.value}
                  onBlur={field.onBlur}
                  onChange={(value) => {
                    field.onChange(value);
                    clearErrors("codigo");
                    clearErrors("root.server");
                  }}
                  disabled={!hydrated || busy || estadoCodigo.agotado}
                  required
                  aria-invalid={Boolean(fieldState.error)}
                  aria-describedby={`codigo-ayuda${fieldState.error ? " codigo-error" : ""}`}
                >
                  <InputOTPGroup className={clasesSlot}>
                    {[0, 1, 2].map((i) => (
                      <InputOTPSlot
                        key={i}
                        index={i}
                        aria-invalid={Boolean(fieldState.error)}
                      />
                    ))}
                  </InputOTPGroup>
                  <InputOTPSeparator className="mx-1 min-[420px]:mx-2" />
                  <InputOTPGroup className={clasesSlot}>
                    {[3, 4, 5].map((i) => (
                      <InputOTPSlot
                        key={i}
                        index={i}
                        aria-invalid={Boolean(fieldState.error)}
                      />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
              )}
            />

            <FieldDescription id="codigo-ayuda" className="text-deep">
              Revisa también la carpeta de spam. Cada código solo sirve una vez.
            </FieldDescription>

            {codigoError && (
              <p className="field-error" id="codigo-error" role="alert">
                <span aria-hidden="true">!</span>
                {codigoError}
                {estadoCodigo.reiniciar && (
                  <>
                    {" "}
                    <Link
                      href="/recuperar-contrasena"
                      className="underline underline-offset-4"
                    >
                      Volver a empezar
                    </Link>
                  </>
                )}
              </p>
            )}
            {requestError && (
              <p className="field-error" role="alert">
                {requestError}
              </p>
            )}
            <p className="sr-only" role="status" aria-live="polite">
              {aviso}
            </p>
            {aviso && (
              <p className="text-xs text-deep" aria-hidden="true">
                {aviso}
              </p>
            )}
          </Field>
        </div>

        <div className="mt-4 flex flex-col items-stretch gap-3">
          <Field>
            <Button
              type="submit"
              onMouseDown={conservarFocoAlPulsar}
              variant="primary"
              style={submitButtonStyle}
              disabled={
                !hydrated ||
                estadoCodigo.agotado ||
                codigo.length !== CODIGO_LONGITUD
              }
              loading={busy}
            >
              {busy ? "Verificando…" : "Verificar"}
            </Button>
            <SupportContact />
          </Field>
        </div>
      </form>
    </Card>
  );
}
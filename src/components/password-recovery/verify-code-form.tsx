"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { RefreshCwIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { useHydrated } from "@/components/onboarding/forms";
import {
  codigoSchema,
  CODIGO_LONGITUD,
  COOLDOWN_REENVIO_SEGUNDOS,
} from "@/lib/contracts/password-recovery";
import { enviarCodigo, solicitarCodigo, RecoveryFailure } from "@/lib/client/password-recovery";
import { SOPORTE_CORREO, SOPORTE_NOTA } from "@/lib/site-info";

// a 360 px las 6 casillas deben caber dentro de la tarjeta: 40 px de ancho y 44 px desde 420 px
const clasesSlot =
  "*:data-[slot=input-otp-slot]:h-12 *:data-[slot=input-otp-slot]:w-10 *:data-[slot=input-otp-slot]:text-xl min-[420px]:*:data-[slot=input-otp-slot]:w-11";

const formatoTiempo = (segundos: number) =>
  `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;

export function VerifyCodeForm({ maskedEmail }: { maskedEmail: string }) {
  const hydrated = useHydrated();
  const router = useRouter();
  const form = useForm<z.infer<typeof codigoSchema>>({
    resolver: zodResolver(codigoSchema),
    defaultValues: { codigo: "" },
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
  } = form;
  const codigo = useWatch({ control, name: "codigo" }) ?? "";
  const [agotado, setAgotado] = useState(false);
  const [reiniciar, setReiniciar] = useState(false);
  // el codigo acaba de enviarse al llegar a esta pantalla, por eso la espera empieza completa
  const [espera, setEspera] = useState(COOLDOWN_REENVIO_SEGUNDOS);
  const [reenviado, setReenviado] = useState(false);
  const [soporte, setSoporte] = useState(false);
  const botonSoporte = useRef<HTMLButtonElement>(null);
  const botonReenviar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!soporte) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSoporte(false);
        botonSoporte.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [soporte]);

  useEffect(() => {
    if (espera <= 0) return;
    const id = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [espera]);

  // el aviso se deriva del estado: los lectores de pantalla solo oyen cuando cambia
  // (al reenviar y al quedar disponible otra vez), no cada segundo de la cuenta regresiva
  const aviso = !reenviado
    ? ""
    : espera > 0
      ? `Si el correo está registrado, enviamos un código nuevo. Podrás reenviar de nuevo en ${COOLDOWN_REENVIO_SEGUNDOS} segundos.`
      : "Ya puedes reenviar el código.";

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
      setReiniciar(detalle?.options.reiniciar === true);
      if (detalle?.options.agotado) {
        setAgotado(true);
        requestAnimationFrame(() => botonReenviar.current?.focus());
      }
      setValue("codigo", "", {
        shouldDirty: false,
        shouldValidate: false,
      });
      setError(
        "codigo",
        { type: "server", message: errorMessage },
        { shouldFocus: !detalle?.options.agotado },
      );
    },
  });
  const resendMutation = useMutation({
    mutationFn: () => solicitarCodigo(),
    onSuccess: () => {
      reset({ codigo: "" });
      setAgotado(false);
      setEspera(COOLDOWN_REENVIO_SEGUNDOS);
      setReenviado(true);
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
    if (!hydrated || verifyMutation.isPending || agotado) return;
    clearErrors("root.server");
    verifyMutation.mutate(values);
  });
  function reenviar() {
    if (espera > 0 || resendMutation.isPending) return;
    clearErrors("codigo");
    clearErrors("root.server");
    resendMutation.mutate();
  }

  return (
    <Card className="mx-auto w-full max-w-md border border-border bg-sage ring-0">
      <form
        noValidate
        onSubmit={verificar}
        aria-busy={busy}
      >
        <CardHeader>
          <span className="eyebrow">VERIFICACIÓN</span>
          <CardTitle>
            <h1 className="m-0 text-2xl font-medium tracking-tight">Verifica tu identidad</h1>
          </CardTitle>
          <CardDescription className="text-deep">
            Escribe el código de 6 dígitos que enviamos a{" "}
            <span className="font-semibold">{maskedEmail}</span>. Vence en 10 minutos.
          </CardDescription>
          <Link
            href="/recuperar-contrasena"
            className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
          >
            Cambiar correo
          </Link>
        </CardHeader>
        <CardContent className="mt-4">
          <Field>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <FieldLabel htmlFor="codigo-verificacion">Código de verificación</FieldLabel>
              <Button
                ref={botonReenviar}
                type="button"
                variant="outline"
                size="xs"
                className="h-11 min-h-11 px-3 text-xs disabled:border-solid"
                disabled={!hydrated || espera > 0 || reenviando}
                onClick={reenviar}
              >
                <RefreshCwIcon aria-hidden="true" />
                {reenviando ? "Reenviando…" : espera > 0 ? `Reenviar en ${formatoTiempo(espera)}` : "Reenviar código"}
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
                  disabled={!hydrated || busy || agotado}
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
                {reiniciar && (
                  <>
                    {" "}
                    <Link href="/recuperar-contrasena" className="underline underline-offset-4">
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
        </CardContent>
        <CardFooter className="mt-4 flex-col items-stretch gap-3 border-border bg-transparent">
          <Field>
            <Button
              type="submit"
              className="h-12 w-full text-sm disabled:border-solid"
              disabled={!hydrated || busy || agotado || codigo.length !== CODIGO_LONGITUD}
            >
              {busy ? "Verificando…" : "Verificar"}
            </Button>
            <div className="text-sm text-deep">
              ¿Problemas para iniciar sesión?{" "}
              <button
                ref={botonSoporte}
                type="button"
                className="inline-flex min-h-11 items-center underline underline-offset-4 transition-colors hover:text-forest"
                aria-expanded={soporte}
                aria-controls="soporte-panel"
                onClick={() => setSoporte((abierto) => !abierto)}
              >
                Contactar soporte
              </button>
              {soporte && (
                <div
                  id="soporte-panel"
                  className="mt-1 rounded border border-forest bg-sage p-3 text-xs leading-relaxed"
                >
                  <p className="font-semibold">Soporte</p>
                  <a
                    href={`mailto:${SOPORTE_CORREO}`}
                    className="break-all font-mono text-[12px] underline underline-offset-2"
                  >
                    {SOPORTE_CORREO}
                  </a>
                  <p className="mt-1">{SOPORTE_NOTA}</p>
                </div>
              )}
            </div>
          </Field>
        </CardFooter>
      </form>
    </Card>
  );
}

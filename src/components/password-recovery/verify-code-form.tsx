"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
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
import { CODIGO_LONGITUD, COOLDOWN_REENVIO_SEGUNDOS } from "@/lib/contracts/password-recovery";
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
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [agotado, setAgotado] = useState(false);
  const [reiniciar, setReiniciar] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reenviando, setReenviando] = useState(false);
  // el codigo acaba de enviarse al llegar a esta pantalla, por eso la espera empieza completa
  const [espera, setEspera] = useState(COOLDOWN_REENVIO_SEGUNDOS);
  const [reenviado, setReenviado] = useState(false);
  const [soporte, setSoporte] = useState(false);
  const botonSoporte = useRef<HTMLButtonElement>(null);
  const botonReenviar = useRef<HTMLButtonElement>(null);
  const pendiente = useRef(false);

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

  async function verificar(e: FormEvent) {
    e.preventDefault();
    if (!hydrated || pendiente.current || codigo.length !== CODIGO_LONGITUD || agotado) return;
    pendiente.current = true;
    setBusy(true);
    setError("");
    try {
      await enviarCodigo(codigo);
      router.replace("/recuperar-contrasena/nueva");
    } catch (failure) {
      const detalle = failure instanceof RecoveryFailure ? failure : null;
      setError(detalle?.message ?? "El servicio no está disponible. Inténtalo más tarde.");
      setReiniciar(detalle?.options.reiniciar === true);
      if (detalle?.options.agotado) {
        setAgotado(true);
        requestAnimationFrame(() => botonReenviar.current?.focus());
      }
      setCodigo("");
    } finally {
      pendiente.current = false;
      setBusy(false);
    }
  }

  async function reenviar() {
    if (espera > 0 || reenviando) return;
    setReenviando(true);
    setError("");
    try {
      await solicitarCodigo();
      setCodigo("");
      setAgotado(false);
      setEspera(COOLDOWN_REENVIO_SEGUNDOS);
      setReenviado(true);
    } catch (failure) {
      setError(failure instanceof RecoveryFailure ? failure.message : "El servicio no está disponible. Inténtalo más tarde.");
    } finally {
      setReenviando(false);
    }
  }

  const invalido = Boolean(error);

  return (
    <Card className="mx-auto w-full max-w-md border border-border ring-0">
      <form noValidate onSubmit={verificar}>
        <CardHeader>
          <span className="eyebrow">VERIFICACIÓN</span>
          <CardTitle>
            <h1 className="m-0 text-2xl font-medium tracking-tight">Verifica tu identidad</h1>
          </CardTitle>
          <CardDescription className="text-deep">
            Escribe el código de 6 dígitos que enviamos a{" "}
            <span className="font-semibold">{maskedEmail}</span>. Vence en 10 minutos.
          </CardDescription>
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
                className="h-11 min-h-11 px-3 text-xs"
                disabled={!hydrated || espera > 0 || reenviando}
                onClick={reenviar}
              >
                <RefreshCwIcon aria-hidden="true" />
                {reenviando ? "Reenviando…" : espera > 0 ? `Reenviar en ${formatoTiempo(espera)}` : "Reenviar código"}
              </Button>
            </div>
            <InputOTP
              id="codigo-verificacion"
              maxLength={CODIGO_LONGITUD}
              pattern={REGEXP_ONLY_DIGITS}
              inputMode="numeric"
              autoComplete="one-time-code"
              value={codigo}
              onChange={(valor) => {
                setCodigo(valor);
                if (error) setError("");
              }}
              disabled={!hydrated || busy || agotado}
              required
              aria-invalid={invalido}
              aria-describedby={`codigo-ayuda${invalido ? " codigo-error" : ""}`}
            >
              <InputOTPGroup className={clasesSlot}>
                {[0, 1, 2].map((i) => (
                  <InputOTPSlot key={i} index={i} aria-invalid={invalido} />
                ))}
              </InputOTPGroup>
              <InputOTPSeparator className="mx-1 min-[420px]:mx-2" />
              <InputOTPGroup className={clasesSlot}>
                {[3, 4, 5].map((i) => (
                  <InputOTPSlot key={i} index={i} aria-invalid={invalido} />
                ))}
              </InputOTPGroup>
            </InputOTP>
            <FieldDescription id="codigo-ayuda" className="text-deep">
              Revisa también la carpeta de spam. Cada código solo sirve una vez.
            </FieldDescription>
            {invalido && (
              <p className="field-error" id="codigo-error" role="alert">
                <span aria-hidden="true">!</span>
                {error}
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
              className="h-12 w-full text-sm"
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

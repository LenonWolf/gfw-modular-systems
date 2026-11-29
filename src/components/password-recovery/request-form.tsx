"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { emailSchema } from "@/lib/contracts/onboarding";
import { Field, useHydrated } from "@/components/onboarding/forms";
import { Icon } from "@/components/onboarding/visuals";
import { RecoveryFailure, solicitarCodigo } from "@/lib/client/password-recovery";

export function RequestForm() {
  const hydrated = useHydrated();
  const router = useRouter();
  const [correo, setCorreo] = useState("");
  const [error, setError] = useState("");
  const [requestError, setRequestError] = useState("");
  const [busy, setBusy] = useState(false);

  const validar = (valor: string) =>
    valor.trim()
      ? emailSchema.safeParse(valor).success
        ? ""
        : "Revisa tu correo. Por ejemplo: nombre@empresa.com."
      : "Ingresa el correo de tu cuenta.";

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!hydrated || busy) return;
    const problema = validar(correo);
    setError(problema);
    if (problema) {
      requestAnimationFrame(() => document.getElementById("correoRecuperacion")?.focus());
      return;
    }
    setBusy(true);
    setRequestError("");
    try {
      await solicitarCodigo(correo.trim());
      router.push("/recuperar-contrasena/verificar");
    } catch (failure) {
      setRequestError(failure instanceof RecoveryFailure ? failure.message : "El servicio no está disponible. Inténtalo más tarde.");
      setBusy(false);
    }
  }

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
      <form noValidate onSubmit={enviar}>
        <fieldset disabled={!hydrated || busy} className="form-fields m-0 min-w-0 border-0 p-0">
          <legend className="sr-only">Recuperar contraseña</legend>
          {requestError && (
            <p className="error-summary" role="alert">
              {requestError}
            </p>
          )}
          <Field
            id="correoRecuperacion"
            type="email"
            value={correo}
            onChange={(v) => {
              setCorreo(v);
              if (error) setError(validar(v));
            }}
            onBlur={() => setError(correo ? validar(correo) : "")}
            error={error}
            placeholder="nombre@empresa.com"
            autoComplete="username"
          />
          <button className="button submit-button" type="submit" disabled={!hydrated || busy}>
            {busy ? "Enviando código…" : "Enviar código"} <Icon name="arrow" />
          </button>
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

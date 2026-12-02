"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PasswordStrength } from "@/components/onboarding/password-strength";
import { Icon } from "@/components/onboarding/visuals";
import { activarCuentaSchema } from "@/lib/contracts/invitacion";
import { errorsOf, type Errors } from "@/lib/contracts/onboarding";
import { SOPORTE_CORREO } from "@/lib/site-info";

type Verificacion = {
  nombreAdmin: string;
  empresa: string;
};

type Estado = "loading" | "ready" | "invalid" | "error";

const field =
  "mt-2 min-h-11 w-full rounded-lg border border-forest bg-sage px-3 py-2 text-sm text-deep";

export function ActivarCuentaForm({ token }: { token: string }) {
  const router = useRouter();
  const [estado, setEstado] = useState<Estado>(token ? "loading" : "invalid");
  const [verificacion, setVerificacion] = useState<Verificacion | null>(null);
  const [errorVerificacion, setErrorVerificacion] = useState("");
  const [nuevaContrasenia, setNuevaContrasenia] = useState("");
  const [confirmarContrasenia, setConfirmarContrasenia] = useState("");
  const [errores, setErrores] = useState<Errors>({});
  const [errorEnvio, setErrorEnvio] = useState("");
  const [enviando, setEnviando] = useState(false);

  const verificar = useCallback(async () => {
    if (!token) return;
    try {
      const response = await fetch(
        `/api/auth/activar-cuenta?token=${encodeURIComponent(token)}`,
        { cache: "no-store", headers: { Accept: "application/json" } },
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorVerificacion(
          payload.error ?? "No se pudo comprobar el enlace. Inténtalo de nuevo.",
        );
        setEstado("error");
        return;
      }
      setErrorVerificacion("");
      if (
        payload.valido === true &&
        typeof payload.nombreAdmin === "string" &&
        typeof payload.empresa === "string"
      ) {
        setVerificacion({
          nombreAdmin: payload.nombreAdmin,
          empresa: payload.empresa,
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
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const timer = window.setTimeout(() => {
      if (active) void verificar();
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [token, verificar]);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    setErrorEnvio("");

    const result = activarCuentaSchema.safeParse({
      token,
      nuevaContrasenia,
      confirmarContrasenia,
    });
    const validationErrors = errorsOf(result);
    setErrores(validationErrors);
    if (!result.success) return;

    setEnviando(true);
    try {
      const response = await fetch("/api/auth/activar-cuenta", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(result.data),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorEnvio(
          payload.error ?? "No se pudo activar la cuenta. Inténtalo de nuevo.",
        );
        return;
      }
      router.replace("/iniciar-sesion");
    } catch {
      setErrorEnvio(
        "No se pudo conectar con el servidor. Inténtalo de nuevo.",
      );
    } finally {
      setEnviando(false);
    }
  }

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
        <form noValidate onSubmit={enviar} className="grid gap-4">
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
            <label htmlFor="nuevaContrasenia" className="block text-sm font-medium">
              Nueva contraseña
            </label>
            <input
              id="nuevaContrasenia"
              type="password"
              autoComplete="new-password"
              value={nuevaContrasenia}
              onChange={(event) => setNuevaContrasenia(event.target.value)}
              aria-invalid={Boolean(errores.nuevaContrasenia)}
              aria-describedby={
                errores.nuevaContrasenia
                  ? "nuevaContrasenia-error password-strength"
                  : "password-strength"
              }
              className={field}
            />
            {errores.nuevaContrasenia && (
              <p id="nuevaContrasenia-error" className="field-error" role="alert">
                {errores.nuevaContrasenia}
              </p>
            )}
            <PasswordStrength value={nuevaContrasenia} />
          </div>

          <div>
            <label htmlFor="confirmarContrasenia" className="block text-sm font-medium">
              Confirmar contraseña
            </label>
            <input
              id="confirmarContrasenia"
              type="password"
              autoComplete="new-password"
              value={confirmarContrasenia}
              onChange={(event) => setConfirmarContrasenia(event.target.value)}
              aria-invalid={Boolean(errores.confirmarContrasenia)}
              aria-describedby={
                errores.confirmarContrasenia ? "confirmarContrasenia-error" : undefined
              }
              className={field}
            />
            {errores.confirmarContrasenia && (
              <p id="confirmarContrasenia-error" className="field-error" role="alert">
                {errores.confirmarContrasenia}
              </p>
            )}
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

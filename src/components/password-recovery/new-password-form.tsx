"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { errorsOf, type Errors } from "@/lib/contracts/onboarding";
import { nuevaContraseniaSchema } from "@/lib/contracts/password-recovery";
import { ErrorSummary, Field, focusFirst, useHydrated } from "@/components/onboarding/forms";
import { PasswordStrength } from "@/components/onboarding/password-strength";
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
  const [values, setValues] = useState({ nuevaContrasenia: "", confirmarContrasenia: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [requestError, setRequestError] = useState("");
  const [reiniciar, setReiniciar] = useState(false);
  const pendiente = useRef(false);

  const validar = (v: typeof values) =>
    aCampos(errorsOf(nuevaContraseniaSchema.safeParse({ contrasenia: v.nuevaContrasenia, confirmarContrasenia: v.confirmarContrasenia })));

  function edit(id: keyof typeof values, value: string) {
    const next = { ...values, [id]: value };
    setValues(next);
    if (errors[id] || (id === "nuevaContrasenia" && errors.confirmarContrasenia)) {
      const todos = validar(next);
      setErrors((old) => {
        const copia = { ...old };
        for (const clave of ["nuevaContrasenia", "confirmarContrasenia"]) {
          delete copia[clave];
          if (todos[clave] && (clave === id || old[clave])) copia[clave] = todos[clave];
        }
        return copia;
      });
    }
  }

  function blur(id: string) {
    const todos = validar(values);
    setErrors((old) => {
      const copia = { ...old };
      delete copia[id];
      if (todos[id] && values[id as keyof typeof values]) copia[id] = todos[id];
      return copia;
    });
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!hydrated || pendiente.current) return;
    const problemas = validar(values);
    setErrors(problemas);
    setSubmitted(true);
    if (Object.keys(problemas).length) {
      focusFirst(problemas);
      return;
    }
    pendiente.current = true;
    setBusy(true);
    setRequestError("");
    try {
      await restablecer(values.nuevaContrasenia, values.confirmarContrasenia);
      router.replace("/iniciar-sesion?recuperada=1");
    } catch (failure) {
      const detalle = failure instanceof RecoveryFailure ? failure : null;
      if (detalle?.options.motivo) {
        // el codigo sigue vigente: se señala el campo para corregirlo sin repetir la verificacion
        const campos = { nuevaContrasenia: detalle.message };
        setErrors(campos);
        focusFirst(campos);
      } else {
        setRequestError(detalle?.message ?? "El servicio no está disponible. Inténtalo más tarde.");
        setReiniciar(detalle?.options.reiniciar === true);
      }
    } finally {
      pendiente.current = false;
      setBusy(false);
      setValues((old) => ({ ...old, confirmarContrasenia: "" }));
    }
  }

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
      <form noValidate onSubmit={enviar}>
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
          {submitted && <ErrorSummary errors={errors} />}
          <Field
            id="nuevaContrasenia"
            type="password"
            value={values.nuevaContrasenia}
            onChange={(v) => edit("nuevaContrasenia", v)}
            onBlur={() => blur("nuevaContrasenia")}
            error={errors.nuevaContrasenia}
            autoComplete="new-password"
            describedBy="password-strength"
          />
          <PasswordStrength value={values.nuevaContrasenia} />
          <Field
            id="confirmarContrasenia"
            type="password"
            value={values.confirmarContrasenia}
            onChange={(v) => edit("confirmarContrasenia", v)}
            onBlur={() => blur("confirmarContrasenia")}
            error={errors.confirmarContrasenia}
            autoComplete="new-password"
          />
          <button className="button submit-button" type="submit" disabled={!hydrated || busy}>
            {busy ? "Guardando…" : "Guardar contraseña"} <Icon name="arrow" />
          </button>
        </fieldset>
      </form>
      <p className="form-note">
        <Icon name="shield" />
        <span>Usa una contraseña única que no hayas usado en otros sitios.</span>
      </p>
    </>
  );
}

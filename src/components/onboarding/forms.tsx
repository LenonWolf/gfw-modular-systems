"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  companySchema,
  adminSchema,
  loginSchema,
  errorsOf,
  states,
  type Errors,
  type Registration,
} from "@/lib/validation/onboarding";
import { Alert, Button, Input } from "@lenonwolf/scre-design-system";
import { validateLogo } from "@/lib/validation/logo";
import { Icon } from "./visuals";
import { PasswordStrength } from "./password-strength";
import { Eye, EyeOff, Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { registerAccount, RegistrationFailure } from "@/lib/client/registration";
import { queueFlashToast, showToast } from "@/components/ui/toast";

const subscribe = () => () => {};
export const useHydrated = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
export const focusFirst = (errors: Errors) =>
  requestAnimationFrame(() =>
    document.getElementById(Object.keys(errors)[0])?.focus(),
  );
const labels: Record<string, string> = {
  razonSocial: "Razón social",
  correoEmp: "Correo empresarial",
  rfc: "RFC",
  giro: "Giro de la empresa",
  estadoEmp: "Estado",
  municipioEmp: "Municipio o alcaldía",
  nombreAdmin: "Nombre completo",
  correoAdmin: "Correo del administrador",
  contraseniaAdmin: "Contraseña",
  confirmarContrasenia: "Confirmar contraseña",
  logo: "Logo de la empresa",
  correoRecuperacion: "Correo de tu cuenta",
  nuevaContrasenia: "Nueva contraseña",
};

export function Field({
  id,
  value,
  onChange,
  onBlur,
  error,
  hint,
  placeholder,
  type = "text",
  autoComplete,
  children,
  disabled = false,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  error?: string;
  hint?: string;
  placeholder?: string;
  type?: string;
  autoComplete?: string;
  children?: ReactNode;
  disabled?: boolean;
  describedBy?: string;
}) {
  const [visible, setVisible] = useState(false);
  // mostrar la contraseña pide dos pasos: el primero avisa que nadie esté mirando la pantalla
  const [confirmingReveal, setConfirmingReveal] = useState(false);
  useEffect(() => {
    if (!confirmingReveal) return;
    const timer = setTimeout(() => setConfirmingReveal(false), 8000);
    return () => clearTimeout(timer);
  }, [confirmingReveal]);
  function toggleVisibility() {
    if (visible) {
      setVisible(false);
    } else if (confirmingReveal) {
      setConfirmingReveal(false);
      setVisible(true);
    } else {
      setConfirmingReveal(true);
    }
  }
  const revealWarningId = `${id}-reveal-warning`;
  const props = {
    id,
    value,
    onBlur,
    disabled,
    required: true,
    "aria-invalid": Boolean(error),
    "aria-describedby":
      [hint && `${id}-hint`, error && `${id}-error`, describedBy]
        .filter(Boolean)
        .join(" ") || undefined,
  };
  return (
    <div className={`field mb-[13px] min-w-0 ${error ? "field-invalid" : ""}`}>
      <label htmlFor={id}>{labels[id]}</label>
      <div className="relative">
        {children ? (
          <select {...props} onChange={(e) => onChange(e.target.value)}>
            {children}
          </select>
        ) : (
          <Input
            {...props}
            type={type === "password" && visible ? "text" : type}
            autoComplete={autoComplete}
            spellCheck={false}
            placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)}
            style={type === "password" ? { paddingRight: "75px" } : undefined}
          />
        )}
        {type === "password" && (
          <button
            className="password-toggle absolute right-0 top-0 inline-flex min-h-11 min-w-11 items-center justify-center bg-transparent px-1 text-deep"
            type="button"
            aria-label={`${visible ? "Ocultar" : confirmingReveal ? "Confirmar mostrar" : "Mostrar"} ${labels[id].toLowerCase()}`}
            title={`${visible ? "Ocultar" : confirmingReveal ? "Confirmar mostrar" : "Mostrar"} ${labels[id].toLowerCase()}`}
            aria-pressed={visible}
            aria-describedby={confirmingReveal ? revealWarningId : undefined}
            onClick={toggleVisibility}
            onBlur={() => setConfirmingReveal(false)}
          >
            {visible ? (
              <EyeOff size={18} aria-hidden="true" />
            ) : confirmingReveal ? (
              <Check size={18} aria-hidden="true" />
            ) : (
              <Eye size={18} aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      {type === "password" && confirmingReveal && (
        <p className="reveal-warning" id={revealWarningId} role="status">
          <Icon name="alert" />
          <span>Asegúrate de que nadie esté viendo tu pantalla. Pulsa «Confirmar» para mostrar la contraseña.</span>
        </p>
      )}
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          <span aria-hidden="true">!</span>
          {error}
        </p>
      )}
    </div>
  );
}

export function ErrorSummary({ errors }: { errors: Errors }) {
  if (!Object.keys(errors).length) return null;

  return (
    <div className="error-summary" role="alert">
      <strong>Revisa los campos indicados.</strong>
      <ul>
        {Object.entries(errors).map(([id, message]) => (
          <li key={id}>
            <a
              href={`#${id}`}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(id)?.focus();
              }}
            >
              {labels[id]}: {message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FormNote() {
  return (
    <>
      <p className="form-note">
        <Icon name="shield" />
        <span>Tu acceso es personal. Mantén tu contraseña en privado.</span>
      </p>
      <noscript>
        <p className="error-summary">
          Activa JavaScript para validar el formulario. El envío está
          deshabilitado.
        </p>
      </noscript>
    </>
  );
}

function Result({ registration = false }: { registration?: boolean }) {
  return (
    <Alert
      className="mt-5"
      variant="success"
      title={registration ? "Empresa y cuenta creadas" : "Sesión iniciada"}
    >
      {registration
        ? "Ya puedes iniciar sesión con tu cuenta de administrador. "
        : "Tu cuenta está lista."}
      {registration && (
        <Link
          href="/iniciar-sesion"
          className="inline-flex min-h-11 items-center text-xs font-semibold underline underline-offset-4"
        >
          Ir a iniciar sesión
        </Link>
      )}
    </Alert>
  );
}

export function LoginForm({ passwordReset = false }: { passwordReset?: boolean } = {}) {
  const hydrated = useHydrated();
  const router = useRouter();
  const [values, setValues] = useState({
    correoAdmin: "",
    contraseniaAdmin: "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);
  const [success, setSuccess] = useState(false);

  const [busy, setBusy] = useState(false);
  const [requestError, setRequestError] = useState("");
  const pendingLogin = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  function edit(id: keyof typeof values, value: string) {
    const next = { ...values, [id]: value };
    setValues(next);
    setSuccess(false);

    if (errors[id]) {
      const all = errorsOf(loginSchema.safeParse(next));
      setErrors((old) => {
        const copy = { ...old };
        delete copy[id];
        if (all[id]) copy[id] = all[id];
        return copy;
      });
    }
  }

  function blur(id: string) {
    const all = errorsOf(loginSchema.safeParse(values));
    setErrors((old) => {
      const next = { ...old };
      delete next[id];
      if (all[id]) next[id] = all[id];
      return next;
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!hydrated || pendingLogin.current) return;

    const next = errorsOf(loginSchema.safeParse(values));
    setErrors(next);
    setSubmitted(true);

    if (Object.keys(next).length) {
      setSuccess(false);
      focusFirst(next);
      return;
    }

    pendingLogin.current = true; setBusy(true); setRequestError("");
    try {
      const result = await signIn("credentials", { ...values, redirect: false });
      if (!mounted.current) return;
      if (!result?.ok || result.error) { setRequestError("No pudimos iniciar sesión. Revisa tus datos e inténtalo de nuevo."); return; }
      queueFlashToast({
        title: "Inicio de sesión exitoso",
        description: "Sesión autenticada correctamente.",
      });
      router.replace("/panel");
    } catch { if (mounted.current) setRequestError("El servicio no está disponible. Inténtalo más tarde."); }
    finally {
      pendingLogin.current = false;
      if (mounted.current) { setBusy(false); setSubmitted(false); setValues((old) => ({ ...old, contraseniaAdmin: "" })); }
    }
  }

  return (
    <>
      <div className="form-heading">
        <span className="eyebrow">BIENVENIDO DE NUEVO</span>
        <h1>
          Iniciar sesión<span className="heading-dot">.</span>
        </h1>
        <p>
          Tu próxima perspectiva empieza aquí.
          <br />
          Ingresa los datos de tu cuenta de administrador.
        </p>
      </div>
      <form noValidate onSubmit={submit}>
        <fieldset disabled={!hydrated || busy} className="form-fields m-0 min-w-0 border-0 p-0">
          <legend className="sr-only">Acceso del administrador</legend>
          {passwordReset && !requestError && (
            <Alert className="mb-4" variant="success" title="Contraseña actualizada">
              Inicia sesión con tu nueva contraseña.
            </Alert>
          )}
          {requestError && (
            <Alert className="error-summary" variant="error">
              {requestError}
            </Alert>
          )}
          {submitted && <ErrorSummary errors={errors} />}
          <Field
            id="correoAdmin"
            type="email"
            value={values.correoAdmin}
            onChange={(v) => edit("correoAdmin", v)}
            onBlur={() => blur("correoAdmin")}
            error={errors.correoAdmin}
            placeholder="nombre@empresa.com"
            autoComplete="username"
          />
          <Field
            id="contraseniaAdmin"
            type="password"
            value={values.contraseniaAdmin}
            onChange={(v) => edit("contraseniaAdmin", v)}
            onBlur={() => blur("contraseniaAdmin")}
            error={errors.contraseniaAdmin}
            placeholder="Tu contraseña"
            autoComplete="current-password"
          />
          <Link
            href="/recuperar-contrasena"
            className="-mt-2 mb-2 inline-flex min-h-11 items-center text-xs font-semibold underline underline-offset-4"
          >
            ¿Olvidaste tu contraseña?
          </Link>
          <Button
            className="button submit-button"
            type="submit"
            disabled={!hydrated || busy}
            loading={busy}
            style={{
              width: "100%",
              minHeight: "48px",
              fontSize: "12px",
              padding: "12px 20px",
            }}
          >
            {busy ? "Iniciando sesión…" : "Iniciar sesión"} <Icon name="arrow" />
          </Button>
        </fieldset>
      </form>
      {success && <Result />}
      <p className="form-note" id="login-lockout-note">
        <Icon name="alert" />
        <span>Por seguridad, después de 5 intentos fallidos el acceso se bloquea durante 15 minutos. Si no recuerdas tu contraseña, recupérala antes de volver a intentarlo.</span>
      </p>
      <FormNote />
      <div className="form-bottom-note">
        <span className="line" />
        <span>UNA PLATAFORMA. NUEVAS POSIBILIDADES.</span>
        <span className="line" />
      </div>
    </>
  );
}

const empty: Registration = {
  razonSocial: "",
  correoEmp: "",
  rfc: "",
  giro: "",
  estadoEmp: "",
  municipioEmp: "",
  nombreAdmin: "",
  correoAdmin: "",
  contraseniaAdmin: "",
  confirmarContrasenia: "",
};
const companyKeys = [
  "razonSocial",
  "correoEmp",
  "rfc",
  "giro",
  "estadoEmp",
  "municipioEmp",
  "logo",
];
export function RegistrationForm() {
  const hydrated = useHydrated();
  const [values, setValues] = useState<Registration>(empty);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);
  const [success, setSuccess] = useState(false);
  const [logo, setLogo] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [logoError, setLogoError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [requestError, setRequestError] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const logoVersion = useRef(0);
  const pending = useRef(false);
  const previewRef = useRef("");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    mounted.current = true;
    // This is an async-generation counter, not a DOM ref: invalidate the latest read on unmount.
    return () => {
      mounted.current = false;
      abortRef.current?.abort();
      // eslint-disable-next-line react-hooks/exhaustive-deps
      logoVersion.current++;
      if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current);
      }
    };
  }, []);

  const validateValues = (data: Registration) => ({
    ...errorsOf(companySchema.safeParse(data)),
    ...errorsOf(adminSchema.safeParse(data)),
  });

  function edit(id: keyof Registration, value: string) {
    const next = {
      ...values,
      [id]: value,
      ...(id === "estadoEmp" ? { municipioEmp: "" } : {}),
    };
    setValues(next);
    setSuccess(false);

    const all = validateValues(next);
    setErrors((old) => {
      const nextErrors: Errors = {};
      for (const key of Object.keys(old)) {
        if (all[key]) nextErrors[key] = all[key];
      }
      if (id === "estadoEmp") delete nextErrors.municipioEmp;
      return nextErrors;
    });
  }

  function blur(id: string) {
    const all = validateValues(values);
    setErrors((old) => {
      const next = { ...old };
      delete next[id];
      if (all[id]) next[id] = all[id];
      return next;
    });
  }

  function clearPreview() {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = "";
    setPreview("");
  }

  async function selectLogo(file?: File) {
    const version = ++logoVersion.current;
    clearPreview();
    setLogo(null);
    setLogoError("");
    setSuccess(false);

    if (!file) {
      pending.current = false;
      setBusy(false);
      return;
    }

    pending.current = true;
    setBusy(true);

    try {
      await validateLogo(file);
      if (version !== logoVersion.current) return;
      const url = URL.createObjectURL(file);
      previewRef.current = url;
      setPreview(url);
      setLogo(file);
    } catch (error) {
      if (version === logoVersion.current) {
        setLogoError(
          error instanceof Error
            ? error.message
            : "No se pudo validar el logo.",
        );
      }
    } finally {
      if (version === logoVersion.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  function removeLogo() {
    if (fileInput.current) fileInput.current.value = "";
    void selectLogo();
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!hydrated || pending.current) return;

    setSubmitted(true);
    setSuccess(false);

    const next =
      step === 0
        ? errorsOf(companySchema.safeParse(values))
        : validateValues(values);

    if (logoError) next.logo = logoError;
    setErrors(next);

    if (Object.keys(next).length) {
      if (Object.keys(next).some((id) => companyKeys.includes(id))) {
        setStep(0);
      }
      focusFirst(next);
      return;
    }

    if (step === 0) {
      setStep(1);
      setSubmitted(false);
      requestAnimationFrame(() =>
        document.getElementById("nombreAdmin")?.focus(),
      );
      return;
    }

    const version = logoVersion.current;
    pending.current = true;
    setBusy(true);
    setRequestError("");
    setSending(true);
    const controller = new AbortController(); abortRef.current = controller;
    const timer = setTimeout(() => controller.abort(), 30_000);

    try {
      if (logo) await validateLogo(logo);
      if (version !== logoVersion.current) return;
      await registerAccount(values, logo, controller.signal);
      if (!mounted.current) return;
      setSuccess(true);
      setSubmitted(false);
      showToast({
        title: "Cuenta creada exitosamente",
        description: "Ya puedes iniciar sesión con tu cuenta de administrador.",
      });
      clearPreview(); setLogo(null); if (fileInput.current) fileInput.current.value = "";
      setValues((old) => ({
        ...old,
        contraseniaAdmin: "",
        confirmarContrasenia: "",
      }));
    } catch (error) {
      if (!mounted.current || version !== logoVersion.current) return;
      const fields = error instanceof RegistrationFailure ? error.fields : {};
      setRequestError(error instanceof RegistrationFailure ? error.message : "No pudimos confirmar el resultado. Intenta iniciar sesión o vuelve a intentarlo.");
      setErrors(fields);
      if (Object.keys(fields).some((key) => companyKeys.includes(key))) setStep(0);
      if (fields.logo) { clearPreview(); setLogo(null); setLogoError(fields.logo); }
      focusFirst(fields);
    } finally {
      clearTimeout(timer); abortRef.current = null;
      if (version === logoVersion.current) {
        pending.current = false;
        if (mounted.current) { setSending(false); setBusy(false); setValues((old) => ({ ...old, contraseniaAdmin: "", confirmarContrasenia: "" })); }
      }
    }
  }
  const field = (
    id: keyof Registration,
    props: {
      hint?: string;
      placeholder?: string;
      type?: string;
      autoComplete?: string;
      children?: ReactNode;
      disabled?: boolean;
      describedBy?: string;
    } = {},
  ) => (
    <Field
      key={id}
      id={id}
      value={values[id]}
      onChange={(v) => edit(id, v)}
      onBlur={() => blur(id)}
      error={errors[id]}
      {...props}
    />
  );
  const municipalities =
    states.find((s) => s.id === values.estadoEmp)?.municipalities ?? [];
  return (
    <>
      <div className="form-heading">
        <span className="eyebrow">EL INICIO DE ALGO MÁS GRANDE</span>
        <h1>
          Registra tu empresa<span className="heading-dot">.</span>
        </h1>
        <p>Crea el espacio de tu organización, empezando por ti.</p>
      </div>
      <ol className="stepper" aria-label="Progreso de registro">
        <li
          aria-current={step === 0 ? "step" : undefined}
          className={step === 0 ? "active" : "complete"}
        >
          <span>{step ? <Icon name="check" /> : "01"}</span> Datos de la empresa
        </li>
        <li
          aria-current={step === 1 ? "step" : undefined}
          className={step === 1 ? "active" : ""}
        >
          <span>02</span> Administrador principal
        </li>
      </ol>
      <form noValidate onSubmit={submit}>
        <fieldset disabled={!hydrated || sending || success} className="form-fields m-0 min-w-0 border-0 p-0">
          <legend className="sr-only">
            {step === 0 ? "Datos de la empresa" : "Administrador principal"}
          </legend>
          <p className="required-note">
            {step === 0
              ? "Todos los campos son obligatorios, excepto el logo."
              : "Serás el administrador principal de tu empresa. Todos los campos son obligatorios."}
          </p>
          {requestError && (
            <Alert className="error-summary" variant="error">
              {requestError}
            </Alert>
          )}
          {submitted && <ErrorSummary errors={errors} />}
          {step === 0 ? (
            <div className="step-content" key="company">
              <div className="form-grid grid grid-cols-1 gap-x-[17px] min-[541px]:grid-cols-2">
                <div className="col-span-full">
                  {field("razonSocial", {
                    placeholder: "Nombre legal de tu empresa",
                    autoComplete: "organization",
                  })}
                </div>
                {field("correoEmp", {
                  type: "email",
                  placeholder: "contacto@empresa.com",
                  autoComplete: "email",
                })}
                {field("rfc", {
                  placeholder: "12 o 13 caracteres",
                  hint: "Se comprueba el formato, no el registro ante el SAT.",
                })}
                <div className="col-span-full">
                  {field("giro", { placeholder: "Ej. Consultoría ambiental" })}
                </div>
                {field("estadoEmp", {
                  children: (
                    <>
                      <option value="">Selecciona un estado</option>
                      {states.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </>
                  ),
                })}
                {field("municipioEmp", {
                  disabled: !values.estadoEmp,
                  children: (
                    <>
                      <option value="">
                        {values.estadoEmp
                          ? "Selecciona un municipio"
                          : "Primero elige un estado"}
                      </option>
                      {municipalities.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </>
                  ),
                })}
              </div>
              <div className={`logo-field ${logoError ? "field-invalid" : ""}`}>
                <label htmlFor="logo">
                  Logo de la empresa <span>Opcional</span>
                </label>
                <div className="logo-upload">
                  {preview ? (
                    // Blob preview is decoded and validated locally; it must not use an image server.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={preview}
                      alt="Vista previa del logo"
                      className="logo-preview"
                    />
                  ) : (
                    <span className="upload-icon">
                      <Icon name="upload" />
                    </span>
                  )}
                  <div>
                    <strong>
                      {logo ? logo.name : "Dale identidad a tu espacio"}
                    </strong>
                    <p id="logo-hint">PNG, JPEG o WebP · Hasta 2 MiB</p>
                    <input
                      ref={fileInput}
                      id="logo"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      aria-invalid={Boolean(logoError)}
                      aria-describedby={`logo-hint${logoError ? " logo-error" : ""}`}
                      onChange={(e) => void selectLogo(e.target.files?.[0])}
                    />
                  </div>
                  {(logo || logoError || busy) && (
                    <button
                      type="button"
                      className="remove-logo"
                      onClick={removeLogo}
                    >
                      Quitar
                    </button>
                  )}
                </div>
                {busy && (
                  <Alert className="field-hint" variant="info">
                    Validando imagen…
                  </Alert>
                )}
                {logoError && (
                  <Alert id="logo-error" className="field-error" variant="error">
                    {logoError}
                  </Alert>
                )}
              </div>
            </div>
          ) : (
            <div className="step-content" key="admin">
              {field("nombreAdmin", {
                placeholder: "Tu nombre completo",
                autoComplete: "name",
              })}
              {field("correoAdmin", {
                type: "email",
                placeholder: "nombre@empresa.com",
                autoComplete: "username",
              })}
              {field("contraseniaAdmin", {
                type: "password",
                placeholder: "Ingresa una contraseña",
                autoComplete: "new-password",
                hint: "Usa una contraseña de al menos 15 caracteres.",
                describedBy: "password-strength",
              })}
              <PasswordStrength value={values.contraseniaAdmin} />
              {field("confirmarContrasenia", {
                type: "password",
                placeholder: "Escríbela una vez más",
                autoComplete: "new-password",
              })}
            </div>
          )}
          <div className="form-actions mt-[18px] flex items-center gap-2.5 min-[541px]:gap-[17px]">
            {step === 1 && (
              <button
                type="button"
                className="back-button"
                disabled={busy}
                // evita que el campo enfocado valide al perder el foco y desplace el botón antes del clic
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setStep(0);
                  setSubmitted(false);
                  setSuccess(false);
                }}
              >
                <Icon name="back" /> Atrás
              </button>
            )}
            <Button
              className="button submit-button"
              type="submit"
              disabled={!hydrated || busy || success}
              loading={busy}
              style={{
                width: "100%",
                minHeight: "48px",
                fontSize: "12px",
                padding: "12px 20px",
              }}
            >
              {busy
                ? (sending ? "Registrando…" : "Validando…")
                : step === 0
                  ? "Continuar"
                  : "Crear empresa y cuenta"}
              <Icon name="arrow" />
            </Button>
          </div>
        </fieldset>
      </form>
      {step === 1 && (
        <p className="mt-3 text-xs leading-5">
          Al crear tu cuenta aceptas las{" "}
          <a href="/condiciones-de-uso" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
            Condiciones de Uso<span className="sr-only"> (se abre en una pestaña nueva)</span>
          </a>{" "}
          y el{" "}
          <a href="/aviso-de-privacidad" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
            Aviso de Privacidad<span className="sr-only"> (se abre en una pestaña nueva)</span>
          </a>
          .
        </p>
      )}
      {success && <Result registration />}
      <FormNote />
    </>
  );
}

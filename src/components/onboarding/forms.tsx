"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type Ref,
  type ReactNode,
} from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import {
  companySchema,
  adminSchema,
  loginSchema,
  states,
  type Errors,
  type Registration,
} from "@/lib/validation/onboarding";
import { Alert, Button, Input } from "@lenonwolf/scre-design-system";
import { submitButtonClass, submitButtonStyle, conservarFocoAlPulsar } from "@/components/ui/submit-button";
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
  inputRef,
  selectRef,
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
  inputRef?: Ref<HTMLInputElement>;
  selectRef?: Ref<HTMLSelectElement>;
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
          <select
            {...props}
            ref={selectRef}
            onChange={(e) => onChange(e.target.value)}
          >
            {children}
          </select>
        ) : (
          <Input
            {...props}
            ref={inputRef}
            type={type === "password" && visible ? "text" : type}
            autoComplete={autoComplete}
            spellCheck={false}
            placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)}
            style={type === "password" ? { paddingRight: "75px" } : undefined}
          />
        )}
        {/* Excepción nativa: interruptor con solo icono y aria-pressed dentro del campo */}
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
  const form = useForm<
    z.input<typeof loginSchema>,
    unknown,
    z.output<typeof loginSchema>
  >({
    resolver: zodResolver(loginSchema),
    defaultValues: { correoAdmin: "", contraseniaAdmin: "" },
    mode: "onBlur",
    shouldFocusError: true,
  });
  const {
    clearErrors,
    control,
    formState,
    getValues,
    handleSubmit,
    reset,
    setError,
    setValue,
  } = form;
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const loginMutation = useMutation({
    mutationFn: async (values: z.output<typeof loginSchema>) => {
      let result;
      try {
        result = await signIn("credentials", { ...values, redirect: false });
      } catch {
        throw new Error("El servicio no está disponible. Inténtalo más tarde.");
      }
      if (!result?.ok || result.error) {
        throw new Error(
          "No pudimos iniciar sesión. Revisa tus datos e inténtalo de nuevo.",
        );
      }
    },
    onSuccess: () => {
      if (!mounted.current) return;
      const correoAdmin = getValues("correoAdmin");
      reset({ correoAdmin, contraseniaAdmin: "" });
      queueFlashToast({
        title: "Inicio de sesión exitoso",
        description: "Sesión autenticada correctamente.",
      });
      router.replace("/panel");
    },
    onError: (failure) => {
      if (!mounted.current) return;
      setValue("contraseniaAdmin", "", {
        shouldDirty: false,
        shouldValidate: false,
      });
      setError("root.server", {
        type: "server",
        message:
          failure instanceof Error
            ? failure.message
            : "El servicio no está disponible. Inténtalo más tarde.",
      });
    },
  });
  const busy = loginMutation.isPending;
  const requestError = formState.errors.root?.server?.message;
  const loginErrors: Errors = {};
  for (const id of ["correoAdmin", "contraseniaAdmin"] as const) {
    const message = formState.errors[id]?.message;
    if (typeof message === "string") loginErrors[id] = message;
  }
  const submit = handleSubmit((values) => {
    if (!hydrated || loginMutation.isPending) return;
    clearErrors("root.server");
    loginMutation.mutate(values);
  });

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
          {formState.isSubmitted && <ErrorSummary errors={loginErrors} />}
          <Controller
            control={control}
            name="correoAdmin"
            render={({ field, fieldState }) => (
              <Field
                id="correoAdmin"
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
          <Controller
            control={control}
            name="contraseniaAdmin"
            render={({ field, fieldState }) => (
              <Field
                id="contraseniaAdmin"
                type="password"
                value={field.value}
                onChange={(value) => {
                  field.onChange(value);
                  clearErrors("root.server");
                }}
                onBlur={field.onBlur}
                inputRef={field.ref}
                error={fieldState.error?.message}
                placeholder="Tu contraseña"
                autoComplete="current-password"
              />
            )}
          />
          <Link
            href="/recuperar-contrasena"
            className="-mt-2 mb-2 inline-flex min-h-11 items-center text-xs font-semibold underline underline-offset-4"
          >
            ¿Olvidaste tu contraseña?
          </Link>
          <Button
            className={submitButtonClass}
            type="submit" onMouseDown={conservarFocoAlPulsar}
            disabled={!hydrated || busy}
            loading={busy}
            style={submitButtonStyle}
          >
            {busy ? "Iniciando sesión…" : "Iniciar sesión"} <Icon name="arrow" />
          </Button>
        </fieldset>
      </form>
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
const companyFieldNames = [
  "razonSocial",
  "correoEmp",
  "rfc",
  "giro",
  "estadoEmp",
  "municipioEmp",
] as const;
const adminFieldNames = [
  "nombreAdmin",
  "correoAdmin",
  "contraseniaAdmin",
  "confirmarContrasenia",
] as const;

export function RegistrationForm() {
  const hydrated = useHydrated();
  const companyForm = useForm<
    z.input<typeof companySchema>,
    unknown,
    z.output<typeof companySchema>
  >({
    resolver: zodResolver(companySchema),
    defaultValues: {
      razonSocial: empty.razonSocial,
      correoEmp: empty.correoEmp,
      rfc: empty.rfc,
      giro: empty.giro,
      estadoEmp: empty.estadoEmp,
      municipioEmp: empty.municipioEmp,
    },
    mode: "onBlur",
    shouldFocusError: true,
  });
  const adminForm = useForm<
    z.input<typeof adminSchema>,
    unknown,
    z.output<typeof adminSchema>
  >({
    resolver: zodResolver(adminSchema),
    defaultValues: {
      nombreAdmin: empty.nombreAdmin,
      correoAdmin: empty.correoAdmin,
      contraseniaAdmin: empty.contraseniaAdmin,
      confirmarContrasenia: empty.confirmarContrasenia,
    },
    mode: "onBlur",
    shouldFocusError: true,
  });
  const [step, setStep] = useState(0);
  const [companyValues, setCompanyValues] =
    useState<z.output<typeof companySchema> | null>(null);
  const [success, setSuccess] = useState(false);
  const [logo, setLogo] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [logoError, setLogoError] = useState("");
  const [validatingLogo, setValidatingLogo] = useState(false);
  const [sending, setSending] = useState(false);
  const [requestError, setRequestError] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const logoVersion = useRef(0);
  const pending = useRef(false);
  const previewRef = useRef("");
  const fileInput = useRef<HTMLInputElement>(null);
  const focusCompanyField = useRef<
    (typeof companyFieldNames)[number] | "logo" | null
  >(null);
  const companySetFocus = companyForm.setFocus;
  const selectedState =
    useWatch({ control: companyForm.control, name: "estadoEmp" }) ?? "";
  const password =
    useWatch({ control: adminForm.control, name: "contraseniaAdmin" }) ?? "";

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
      setValidatingLogo(false);
      return;
    }

    pending.current = true;
    setValidatingLogo(true);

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
        setValidatingLogo(false);
      }
    }
  }

  function removeLogo() {
    if (fileInput.current) fileInput.current.value = "";
    void selectLogo();
  }

  useEffect(() => {
    if (step !== 0 || !focusCompanyField.current) return;
    const field = focusCompanyField.current;
    focusCompanyField.current = null;
    if (field === "logo") {
      fileInput.current?.focus();
    } else {
      companySetFocus(field);
    }
  }, [step, companySetFocus]);

  const registrationMutation = useMutation({
    mutationFn: async ({
      values,
      selectedLogo,
      version,
    }: {
      values: Registration;
      selectedLogo: File | null;
      version: number;
    }) => {
      const controller = new AbortController();
      abortRef.current = controller;
      const timer = window.setTimeout(() => controller.abort(), 30_000);
      try {
        setSending(true);
        if (selectedLogo) {
          setValidatingLogo(true);
          await validateLogo(selectedLogo);
        }
        if (version !== logoVersion.current) return false;
        await registerAccount(values, selectedLogo, controller.signal);
        return true;
      } finally {
        window.clearTimeout(timer);
        if (abortRef.current === controller) abortRef.current = null;
        if (version === logoVersion.current && mounted.current) {
          setValidatingLogo(false);
          setSending(false);
        }
      }
    },
    onSuccess: (completed, variables) => {
      if (
        !completed ||
        !mounted.current ||
        variables.version !== logoVersion.current
      ) {
        return;
      }
      setSuccess(true);
      showToast({
        title: "Cuenta creada exitosamente",
        description: "Ya puedes iniciar sesión con tu cuenta de administrador.",
      });
      clearPreview();
      setLogo(null);
      if (fileInput.current) fileInput.current.value = "";
      adminForm.reset({
        nombreAdmin: adminForm.getValues("nombreAdmin"),
        correoAdmin: adminForm.getValues("correoAdmin"),
        contraseniaAdmin: "",
        confirmarContrasenia: "",
      });
    },
    onError: (failure, variables) => {
      if (
        !mounted.current ||
        variables.version !== logoVersion.current
      ) {
        return;
      }
      const fields =
        failure instanceof RegistrationFailure ? failure.fields : {};
      setRequestError(
        failure instanceof RegistrationFailure
          ? failure.message
          : "No pudimos confirmar el resultado. Intenta iniciar sesión o vuelve a intentarlo.",
      );

      let firstCompanyError:
        | (typeof companyFieldNames)[number]
        | "logo"
        | null = null;
      for (const name of companyFieldNames) {
        const message = fields[name];
        if (!message) continue;
        companyForm.setError(name, { type: "server", message });
        firstCompanyError ??= name;
      }
      if (fields.logo) {
        clearPreview();
        setLogo(null);
        setLogoError(fields.logo);
        firstCompanyError ??= "logo";
      }

      let firstAdminError: (typeof adminFieldNames)[number] | null = null;
      for (const name of adminFieldNames) {
        const message = fields[name];
        if (!message) continue;
        adminForm.setError(
          name,
          { type: "server", message },
          { shouldFocus: firstAdminError === null },
        );
        firstAdminError ??= name;
      }

      if (firstCompanyError) {
        focusCompanyField.current = firstCompanyError;
        setStep(0);
      }
    },
    onSettled: (_data, error, variables) => {
      if (variables.version !== logoVersion.current) return;
      if (mounted.current) {
        setValidatingLogo(false);
        setSending(false);
        if (error) {
          adminForm.setValue("contraseniaAdmin", "", {
            shouldDirty: false,
            shouldValidate: false,
          });
          adminForm.setValue("confirmarContrasenia", "", {
            shouldDirty: false,
            shouldValidate: false,
          });
        }
      }
    },
  });

  const companyField = (
    id: (typeof companyFieldNames)[number],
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
    <Controller
      key={id}
      control={companyForm.control}
      name={id}
      render={({ field, fieldState }) => (
        <Field
          id={id}
          value={field.value}
          onChange={(value) => {
            field.onChange(value);
            if (id === "estadoEmp") {
              companyForm.setValue("municipioEmp", "", {
                shouldDirty: true,
              });
              companyForm.clearErrors("municipioEmp");
            }
          }}
          onBlur={field.onBlur}
          inputRef={props.children ? undefined : field.ref}
          selectRef={props.children ? field.ref : undefined}
          error={
            id === "municipioEmp" && !selectedState
              ? undefined
              : fieldState.error?.message
          }
          {...props}
        />
      )}
    />
  );
  const adminField = (
    id: (typeof adminFieldNames)[number],
    props: {
      hint?: string;
      placeholder?: string;
      type?: string;
      autoComplete?: string;
      describedBy?: string;
    } = {},
  ) => (
    <Controller
      key={id}
      control={adminForm.control}
      name={id}
      render={({ field, fieldState }) => (
        <Field
          id={id}
          value={field.value}
          onChange={field.onChange}
          onBlur={field.onBlur}
          inputRef={field.ref}
          error={fieldState.error?.message}
          {...props}
        />
      )}
    />
  );
  const busy = validatingLogo || registrationMutation.isPending;
  const companyErrors: Errors = {};
  for (const id of companyFieldNames) {
    const message = companyForm.formState.errors[id]?.message;
    if (typeof message === "string") companyErrors[id] = message;
  }
  if (logoError) companyErrors.logo = logoError;
  const adminErrors: Errors = {};
  for (const id of adminFieldNames) {
    const message = adminForm.formState.errors[id]?.message;
    if (typeof message === "string") adminErrors[id] = message;
  }
  const municipalities =
    states.find((state) => state.id === selectedState)?.municipalities ?? [];

  const onCompanyValid = (values: z.output<typeof companySchema>) => {
    if (logoError) {
      requestAnimationFrame(() => fileInput.current?.focus());
      return;
    }
    setCompanyValues(values);
    setStep(1);
    requestAnimationFrame(() => adminForm.setFocus("nombreAdmin"));
  };
  const onAdminValid = (values: z.output<typeof adminSchema>) => {
    if (
      !hydrated ||
      !companyValues ||
      registrationMutation.isPending
    ) {
      return;
    }
    setSuccess(false);
    setRequestError("");
    companyForm.clearErrors();
    adminForm.clearErrors();
    registrationMutation.mutate({
      values: { ...companyValues, ...values },
      selectedLogo: logo,
      version: logoVersion.current,
    });
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    if (
      pending.current ||
      (step === 1 && registrationMutation.isPending)
    ) {
      event.preventDefault();
      return;
    }
    const handle =
      step === 0
        ? companyForm.handleSubmit(onCompanyValid)
        : adminForm.handleSubmit(onAdminValid);
    void handle(event);
  };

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
          {step === 0 && companyForm.formState.isSubmitted && (
            <ErrorSummary errors={companyErrors} />
          )}
          {step === 1 && adminForm.formState.isSubmitted && (
            <ErrorSummary errors={adminErrors} />
          )}
          {step === 0 ? (
            <div className="step-content" key="company">
              <div className="form-grid grid grid-cols-1 gap-x-[17px] min-[541px]:grid-cols-2">
                <div className="col-span-full">
                  {companyField("razonSocial", {
                    placeholder: "Nombre legal de tu empresa",
                    autoComplete: "organization",
                  })}
                </div>
                {companyField("correoEmp", {
                  type: "email",
                  placeholder: "contacto@empresa.com",
                  autoComplete: "email",
                })}
                {companyField("rfc", {
                  placeholder: "12 o 13 caracteres",
                  hint: "Se comprueba el formato, no el registro ante el SAT.",
                })}
                <div className="col-span-full">
                  {companyField("giro", { placeholder: "Ej. Consultoría ambiental" })}
                </div>
                {companyField("estadoEmp", {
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
                {companyField("municipioEmp", {
                  disabled: !selectedState,
                  children: (
                    <>
                      <option value="">
                        {selectedState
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
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={removeLogo}
                      aria-label="Quitar logo"
                    >
                      Quitar
                    </Button>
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
              {adminField("nombreAdmin", {
                placeholder: "Tu nombre completo",
                autoComplete: "name",
              })}
              {adminField("correoAdmin", {
                type: "email",
                placeholder: "nombre@empresa.com",
                autoComplete: "username",
              })}
              {adminField("contraseniaAdmin", {
                type: "password",
                placeholder: "Ingresa una contraseña",
                autoComplete: "new-password",
                hint: "Usa una contraseña de al menos 15 caracteres.",
                describedBy: "password-strength",
              })}
              <PasswordStrength value={password} />
              {adminField("confirmarContrasenia", {
                type: "password",
                placeholder: "Escríbela una vez más",
                autoComplete: "new-password",
              })}
            </div>
          )}
          <div className="form-actions mt-[18px] flex items-center gap-2.5 min-[541px]:gap-[17px]">
            {step === 1 && (
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                // evita que el campo enfocado valide al perder el foco y desplace el botón antes del clic
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setStep(0);
                  setSuccess(false);
                }}
              >
                <Icon name="back" /> Atrás
              </Button>
            )}
            <Button
              className={submitButtonClass}
              type="submit" onMouseDown={conservarFocoAlPulsar}
              disabled={!hydrated || busy || success}
              loading={busy}
              style={submitButtonStyle}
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

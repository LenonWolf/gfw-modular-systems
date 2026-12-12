"use client";

import { useCallback, useEffect, useReducer, useRef, type FormEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Alert, Button } from "@lenonwolf/scre-design-system";
import {
    conservarFocoAlPulsar,
    submitButtonClass,
    submitButtonStyle,
} from "@/components/ui/submit-button";
import { showToast } from "@/components/ui/toast";
import { registerAccount, RegistrationFailure } from "@/lib/client/registration";
import { validateLogo } from "@/lib/validation/logo";
import {
    adminSchema,
    companySchema,
    type Errors,
    type Registration,
} from "@/lib/validation/onboarding";
import { ErrorSummary, FormNote, Result, useHydrated } from "./onboarding-field";
import {
    AdminStep,
    CompanyStep,
    adminFieldNames,
    companyFieldNames,
} from "./registration-steps";
import { useLogoUpload } from "./use-logo-upload";
import { Icon } from "./visuals";

type CompanyOutput = z.output<typeof companySchema>;

type RegistrationState = {
    step: 0 | 1;
    companyValues: CompanyOutput | null;
    success: boolean;
    sending: boolean;
    requestError: string;
};

type RegistrationAction =
    | { type: "nextStep"; values: CompanyOutput }
    | { type: "backToCompany" }
    | { type: "startSubmit" }
    | { type: "setSending"; sending: boolean }
    | { type: "succeed" }
    | { type: "fail"; message: string; backToCompany?: boolean }
    | { type: "clearSuccess" };

const INITIAL_STATE: RegistrationState = {
    step: 0,
    companyValues: null,
    success: false,
    sending: false,
    requestError: "",
};

function registrationReducer(
    state: RegistrationState,
    action: RegistrationAction,
): RegistrationState {
    switch (action.type) {
        case "nextStep":
        return { ...state, companyValues: action.values, step: 1 };
        case "backToCompany":
        return { ...state, step: 0, success: false };
        case "startSubmit":
        return { ...state, success: false, requestError: "" };
        case "setSending":
        return { ...state, sending: action.sending };
        case "succeed":
        return { ...state, success: true, sending: false };
        case "fail":
        return {
            ...state,
            sending: false,
            requestError: action.message,
            step: action.backToCompany ? 0 : state.step,
        };
        case "clearSuccess":
        return state.success ? { ...state, success: false } : state;
    }
}

export function RegistrationForm() {
    const hydrated = useHydrated();
    const [state, dispatch] = useReducer(registrationReducer, INITIAL_STATE);

    const companyForm = useForm<
        z.input<typeof companySchema>,
        unknown,
        CompanyOutput
    >({
        resolver: zodResolver(companySchema),
        defaultValues: {
        razonSocial: "",
        correoEmp: "",
        rfc: "",
        giro: "",
        estadoEmp: "",
        municipioEmp: "",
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
        nombreAdmin: "",
        correoAdmin: "",
        contraseniaAdmin: "",
        confirmarContrasenia: "",
        },
        mode: "onBlur",
        shouldFocusError: true,
    });

    const clearSuccess = useCallback(() => dispatch({ type: "clearSuccess" }), []);
    const {
        logo,
        preview,
        logoError,
        validatingLogo,
        logoVersion,
        pendingRef,
        fileInputRef,
        selectLogo,
        removeLogo,
        resetLogo,
        failLogo,
        setValidating,
    } = useLogoUpload(clearSuccess);

    const abortRef = useRef<AbortController | null>(null);
    const mounted = useRef(true);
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
        return () => {
        mounted.current = false;
        abortRef.current?.abort();
        };
    }, []);

    useEffect(() => {
        if (state.step !== 0 || !focusCompanyField.current) return;
        const field = focusCompanyField.current;
        focusCompanyField.current = null;
        if (field === "logo") {
        fileInputRef.current?.focus();
        } else {
        companySetFocus(field);
        }
    }, [state.step, companySetFocus, fileInputRef]);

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
            dispatch({ type: "setSending", sending: true });
            if (selectedLogo) {
            setValidating(true);
            await validateLogo(selectedLogo);
            }
            if (version !== logoVersion.current) return false;
            await registerAccount(values, selectedLogo, controller.signal);
            return true;
        } finally {
            window.clearTimeout(timer);
            if (abortRef.current === controller) abortRef.current = null;
            if (version === logoVersion.current && mounted.current) {
            setValidating(false);
            dispatch({ type: "setSending", sending: false });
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
        dispatch({ type: "succeed" });
        showToast({
            title: "Cuenta creada exitosamente",
            description: "Ya puedes iniciar sesión con tu cuenta de administrador.",
        });
        resetLogo();
        adminForm.reset({
            nombreAdmin: adminForm.getValues("nombreAdmin"),
            correoAdmin: adminForm.getValues("correoAdmin"),
            contraseniaAdmin: "",
            confirmarContrasenia: "",
        });
        },
        onError: (failure, variables) => {
        if (!mounted.current || variables.version !== logoVersion.current) return;
        const fields =
            failure instanceof RegistrationFailure ? failure.fields : {};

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
            failLogo(fields.logo);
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

        if (firstCompanyError) focusCompanyField.current = firstCompanyError;

        dispatch({
            type: "fail",
            message:
            failure instanceof RegistrationFailure
                ? failure.message
                : "No pudimos confirmar el resultado. Intenta iniciar sesión o vuelve a intentarlo.",
            backToCompany: Boolean(firstCompanyError),
        });
        },
        onSettled: (_data, error, variables) => {
        if (variables.version !== logoVersion.current || !mounted.current) return;
        setValidating(false);
        dispatch({ type: "setSending", sending: false });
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
        },
    });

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

    const onCompanyValid = (values: CompanyOutput) => {
        if (logoError) {
        requestAnimationFrame(() => fileInputRef.current?.focus());
        return;
        }
        dispatch({ type: "nextStep", values });
        requestAnimationFrame(() => adminForm.setFocus("nombreAdmin"));
    };

    const onAdminValid = (values: z.output<typeof adminSchema>) => {
        if (!hydrated || !state.companyValues || registrationMutation.isPending) {
        return;
        }
        dispatch({ type: "startSubmit" });
        companyForm.clearErrors();
        adminForm.clearErrors();
        registrationMutation.mutate({
        values: { ...state.companyValues, ...values },
        selectedLogo: logo,
        version: logoVersion.current,
        });
    };

    const submit = (event: FormEvent<HTMLFormElement>) => {
        if (pendingRef.current || (state.step === 1 && registrationMutation.isPending)) {
        event.preventDefault();
        return;
        }
        const handle =
        state.step === 0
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
            aria-current={state.step === 0 ? "step" : undefined}
            className={state.step === 0 ? "active" : "complete"}
            >
            <span>{state.step ? <Icon name="check" /> : "01"}</span> Datos de la
            empresa
            </li>
            <li
            aria-current={state.step === 1 ? "step" : undefined}
            className={state.step === 1 ? "active" : ""}
            >
            <span>02</span> Administrador principal
            </li>
        </ol>
        <form noValidate onSubmit={submit}>
            <fieldset
            disabled={!hydrated || state.sending || state.success}
            className="form-fields m-0 min-w-0 border-0 p-0"
            >
            <legend className="sr-only">
                {state.step === 0 ? "Datos de la empresa" : "Administrador principal"}
            </legend>
            <p className="required-note">
                {state.step === 0
                ? "Todos los campos son obligatorios, excepto el logo."
                : "Serás el administrador principal de tu empresa. Todos los campos son obligatorios."}
            </p>
            {state.requestError && (
                <Alert className="error-summary" variant="error">
                {state.requestError}
                </Alert>
            )}
            {state.step === 0 && companyForm.formState.isSubmitted && (
                <ErrorSummary errors={companyErrors} />
            )}
            {state.step === 1 && adminForm.formState.isSubmitted && (
                <ErrorSummary errors={adminErrors} />
            )}
            {state.step === 0 ? (
                <CompanyStep
                control={companyForm.control}
                selectedState={selectedState}
                onStateChange={() => {
                    companyForm.setValue("municipioEmp", "", { shouldDirty: true });
                    companyForm.clearErrors("municipioEmp");
                }}
                logo={logo}
                preview={preview}
                logoError={logoError}
                busy={busy}
                fileInputRef={fileInputRef}
                onSelectLogo={(file) => void selectLogo(file)}
                onRemoveLogo={removeLogo}
                />
            ) : (
                <AdminStep control={adminForm.control} password={password} />
            )}
            <div className="form-actions mt-[18px] flex items-center gap-2.5 min-[541px]:gap-[17px]">
                {state.step === 1 && (
                <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    // evita que el campo enfocado valide al perder el foco y desplace el botón antes del clic
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => dispatch({ type: "backToCompany" })}
                >
                    <Icon name="back" /> Atrás
                </Button>
                )}
                <Button
                className={submitButtonClass}
                type="submit"
                onMouseDown={conservarFocoAlPulsar}
                disabled={!hydrated || busy || state.success}
                loading={busy}
                style={submitButtonStyle}
                >
                {busy
                    ? state.sending
                    ? "Registrando…"
                    : "Validando…"
                    : state.step === 0
                    ? "Continuar"
                    : "Crear empresa y cuenta"}
                <Icon name="arrow" />
                </Button>
            </div>
            </fieldset>
        </form>
        {state.step === 1 && (
            <p className="mt-3 text-xs leading-5">
            Al crear tu cuenta aceptas las{" "}
            <a
                href="/condiciones-de-uso"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
            >
                Condiciones de Uso
                <span className="sr-only"> (se abre en una pestaña nueva)</span>
            </a>{" "}
            y el{" "}
            <a
                href="/aviso-de-privacidad"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
            >
                Aviso de Privacidad
                <span className="sr-only"> (se abre en una pestaña nueva)</span>
            </a>
            .
            </p>
        )}
        {state.success && <Result registration />}
        <FormNote />
        </>
    );
}
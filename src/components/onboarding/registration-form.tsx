"use client";

import { useCallback, useEffect, useReducer, useRef, type FormEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { Alert, Button } from "@lenonwolf/scre-design-system";
import {
    conservarFocoAlPulsar,
    submitButtonClass,
    submitButtonStyle,
} from "@/components/ui/submit-button";
import { adminSchema, companySchema, type Errors } from "@/lib/validation/onboarding";
import { ErrorSummary, FormNote, Result, useHydrated } from "./onboarding-field";
import { RegistrationHeader, RegistrationLegalNote } from "./registration-chrome";
import { INITIAL_STATE, registrationReducer, type CompanyOutput } from "./registration-reducer";
import {
    AdminStep,
    CompanyStep,
    adminFieldNames,
    companyFieldNames,
} from "./registration-steps";
import { useLogoUpload } from "./use-logo-upload";
import { useRegistrationMutation, type CompanyFocusTarget } from "./use-registration-mutation";
import { Icon } from "./visuals";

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

    const focusCompanyField = useRef<CompanyFocusTarget>(null);

    const companySetFocus = companyForm.setFocus;
    const selectedState =
        useWatch({ control: companyForm.control, name: "estadoEmp" }) ?? "";
    const password =
        useWatch({ control: adminForm.control, name: "contraseniaAdmin" }) ?? "";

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

    const registrationMutation = useRegistrationMutation({
        companyForm,
        adminForm,
        dispatch,
        focusCompanyFieldRef: focusCompanyField,
        logoUpload: { logoVersion, setValidating, resetLogo, failLogo },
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
        <RegistrationHeader step={state.step} />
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
        {state.step === 1 && <RegistrationLegalNote />}
        {state.success && <Result registration />}
        <FormNote />
        </>
    );
}

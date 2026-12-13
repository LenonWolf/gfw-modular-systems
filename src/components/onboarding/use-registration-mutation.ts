"use client";

import { useEffect, useRef, type Dispatch, type RefObject } from "react";
import { useMutation } from "@tanstack/react-query";
import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { showToast } from "@/components/ui/toast";
import { registerAccount, RegistrationFailure } from "@/lib/client/registration";
import { validateLogo } from "@/lib/validation/logo";
import type { adminSchema, companySchema, Registration } from "@/lib/validation/onboarding";
import type { CompanyOutput, RegistrationAction } from "./registration-reducer";
import { adminFieldNames, companyFieldNames } from "./registration-steps";
import type { useLogoUpload } from "./use-logo-upload";

export type CompanyFocusTarget = (typeof companyFieldNames)[number] | "logo" | null;

// Envío del registro: valida el logo, crea empresa y cuenta, reparte los errores del servidor
// entre los dos pasos y cancela la petición si el formulario se desmonta
export function useRegistrationMutation({
    companyForm,
    adminForm,
    dispatch,
    focusCompanyFieldRef,
    logoUpload,
}: {
    companyForm: UseFormReturn<z.input<typeof companySchema>, unknown, CompanyOutput>;
    adminForm: UseFormReturn<z.input<typeof adminSchema>, unknown, z.output<typeof adminSchema>>;
    dispatch: Dispatch<RegistrationAction>;
    focusCompanyFieldRef: RefObject<CompanyFocusTarget>;
    logoUpload: Pick<ReturnType<typeof useLogoUpload>, "logoVersion" | "setValidating" | "resetLogo" | "failLogo">;
}) {
    const { logoVersion, setValidating, resetLogo, failLogo } = logoUpload;
    const abortRef = useRef<AbortController | null>(null);
    const mounted = useRef(true);

    useEffect(() => {
        mounted.current = true;
        return () => {
        mounted.current = false;
        abortRef.current?.abort();
        };
    }, []);

    return useMutation({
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

        if (firstCompanyError) focusCompanyFieldRef.current = firstCompanyError;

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
}

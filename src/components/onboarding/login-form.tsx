"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Alert, Button } from "@lenonwolf/scre-design-system";
import {
    conservarFocoAlPulsar,
    submitButtonClass,
    submitButtonStyle,
} from "@/components/ui/submit-button";
import { queueFlashToast } from "@/components/ui/toast";
import { loginSchema, type Errors } from "@/lib/validation/onboarding";
import { ErrorSummary, Field, FormNote, useHydrated } from "./onboarding-field";
import { Icon } from "./visuals";

export function LoginForm({ passwordReset = false }: { passwordReset?: boolean } = {}) {
    const hydrated = useHydrated();
    const router = useRouter();
    const {
        clearErrors,
        control,
        formState,
        getValues,
        handleSubmit,
        reset,
        setError,
        setValue,
    } = useForm<
        z.input<typeof loginSchema>,
        unknown,
        z.output<typeof loginSchema>
    >({
        resolver: zodResolver(loginSchema),
        defaultValues: { correoAdmin: "", contraseniaAdmin: "" },
        mode: "onBlur",
        shouldFocusError: true,
    });

    const mounted = useRef(true);
    useEffect(() => {
        mounted.current = true;
        return () => {
        mounted.current = false;
        };
    }, []);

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
            <fieldset
            disabled={!hydrated || busy}
            className="form-fields m-0 min-w-0 border-0 p-0"
            >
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
                type="submit"
                onMouseDown={conservarFocoAlPulsar}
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
            <span>
            Por seguridad, después de 5 intentos fallidos el acceso se bloquea durante 15
            minutos. Si no recuerdas tu contraseña, recupérala antes de volver a intentarlo.
            </span>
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
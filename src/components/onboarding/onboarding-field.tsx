"use client";

import {
    useEffect,
    useState,
    useSyncExternalStore,
    type ReactNode,
    type Ref,
} from "react";
import Link from "next/link";
import { Check, Eye, EyeOff } from "lucide-react";
import { Alert, Input } from "@lenonwolf/scre-design-system";
import type { Errors } from "@/lib/validation/onboarding";
import { Icon } from "./visuals";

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

type RevealState = "hidden" | "confirming" | "visible";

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
    // mostrar la contraseña pide dos pasos: el primero avisa que nadie esté mirando la pantalla
    const [reveal, setReveal] = useState<RevealState>("hidden");
    const visible = reveal === "visible";
    const confirmingReveal = reveal === "confirming";

    useEffect(() => {
        if (!confirmingReveal) return;
        const timer = setTimeout(
        () => setReveal((current) => (current === "confirming" ? "hidden" : current)),
        8000,
        );
        return () => clearTimeout(timer);
    }, [confirmingReveal]);

    function toggleVisibility() {
        setReveal((current) => {
        if (current === "visible") return "hidden";
        if (current === "confirming") return "visible";
        return "confirming";
        });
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
                onBlur={() =>
                setReveal((current) => (current === "confirming" ? "hidden" : current))
                }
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
            <span>
                Asegúrate de que nadie esté viendo tu pantalla. Pulsa «Confirmar» para
                mostrar la contraseña.
            </span>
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

export function FormNote() {
    return (
        <>
        <p className="form-note">
            <Icon name="shield" />
            <span>Tu acceso es personal. Mantén tu contraseña en privado.</span>
        </p>
        <noscript>
            <p className="error-summary">
            Activa JavaScript para validar el formulario. El envío está deshabilitado.
            </p>
        </noscript>
        </>
    );
}

export function Result({ registration = false }: { registration?: boolean }) {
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
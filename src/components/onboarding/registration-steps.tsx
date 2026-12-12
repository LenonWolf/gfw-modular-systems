"use client";

import type { ReactNode, RefObject } from "react";
import { Controller, type Control } from "react-hook-form";
import { z } from "zod";
import { Alert, Button } from "@lenonwolf/scre-design-system";
import {
    adminSchema,
    companySchema,
    states,
} from "@/lib/validation/onboarding";
import { Field } from "./onboarding-field";
import { PasswordStrength } from "./password-strength";
import { Icon } from "./visuals";

export const companyFieldNames = [
    "razonSocial",
    "correoEmp",
    "rfc",
    "giro",
    "estadoEmp",
    "municipioEmp",
] as const;

export const adminFieldNames = [
    "nombreAdmin",
    "correoAdmin",
    "contraseniaAdmin",
    "confirmarContrasenia",
] as const;

type CompanyControl = Control<
    z.input<typeof companySchema>,
    unknown,
    z.output<typeof companySchema>
>;

type AdminControl = Control<
    z.input<typeof adminSchema>,
    unknown,
    z.output<typeof adminSchema>
>;

type CompanyStepProps = {
    control: CompanyControl;
    selectedState: string;
    onStateChange: () => void;
    logo: File | null;
    preview: string;
    logoError: string;
    busy: boolean;
    fileInputRef: RefObject<HTMLInputElement | null>;
    onSelectLogo: (file?: File) => void;
    onRemoveLogo: () => void;
};

export function CompanyStep({
    control,
    selectedState,
    onStateChange,
    logo,
    preview,
    logoError,
    busy,
    fileInputRef,
    onSelectLogo,
    onRemoveLogo,
}: CompanyStepProps) {
    const municipalities =
        states.find((state) => state.id === selectedState)?.municipalities ?? [];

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
        control={control}
        name={id}
        render={({ field, fieldState }) => (
            <Field
            id={id}
            value={field.value}
            onChange={(value) => {
                field.onChange(value);
                if (id === "estadoEmp") onStateChange();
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

    return (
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
                <strong>{logo ? logo.name : "Dale identidad a tu espacio"}</strong>
                <p id="logo-hint">PNG, JPEG o WebP · Hasta 2 MiB</p>
                <input
                ref={fileInputRef}
                id="logo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                aria-invalid={Boolean(logoError)}
                aria-describedby={`logo-hint${logoError ? " logo-error" : ""}`}
                onChange={(e) => onSelectLogo(e.target.files?.[0])}
                />
            </div>
            {(logo || logoError || busy) && (
                <Button
                type="button"
                variant="secondary"
                onClick={onRemoveLogo}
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
    );
}

export function AdminStep({
    control,
    password,
}: {
    control: AdminControl;
    password: string;
}) {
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
        control={control}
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

    return (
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
    );
}
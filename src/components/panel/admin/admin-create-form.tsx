"use client";

import { useRef, useState, type FormEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import {
    Alert,
    Button,
    Card,
    Input,
    colors,
    spacing,
} from "@lenonwolf/scre-design-system";
import { conservarFocoAlPulsar } from "@/components/ui/submit-button";
import type { RolAdministrador } from "@/lib/admin-roles";
import { crearAdministradorSchema } from "@/lib/validation/administradores";
import type { CrearAdministradorVariables } from "@/hooks/use-administradores";
import type { PanelAdmin } from "../panel-data";
import { adminStyles, roleLabel } from "./admin-helpers";

type AdminCreateFormProps = {
    preview: boolean;
    canManage: boolean;
    hasLoadedData: boolean;
    writesPending: boolean;
    isCreating: boolean;
    admins: PanelAdmin[];
    assignableRoles: RolAdministrador[];
    onCreate: (
        variables: CrearAdministradorVariables,
        callbacks: {
        onSuccess: (created: PanelAdmin) => void;
        onError: (error: Error) => void;
        },
    ) => void;
};

export function AdminCreateForm({
    preview,
    canManage,
    hasLoadedData,
    writesPending,
    isCreating,
    admins,
    assignableRoles,
    onCreate,
}: AdminCreateFormProps) {
    const optimisticIdSequence = useRef(0);
    const [submitSuccess, setSubmitSuccess] = useState("");

    const { clearErrors, control, formState, handleSubmit, reset, setError } =
        useForm<
        z.input<typeof crearAdministradorSchema>,
        unknown,
        z.output<typeof crearAdministradorSchema>
        >({
        resolver: zodResolver(crearAdministradorSchema),
        defaultValues: {
            nombreAdmin: "",
            correoAdmin: "",
            rolAdmin: "OPERADOR",
        },
        mode: "onBlur",
        shouldFocusError: true,
        });

    const submitError = formState.errors.root?.server?.message;

    function handleCreate(event: FormEvent<HTMLFormElement>) {
        if (writesPending || !canManage || !hasLoadedData) {
        event.preventDefault();
        return;
        }
        const optimisticId = `optimistic-${Date.now()}-${++optimisticIdSequence.current}`;
        const submit = handleSubmit((datos) => {
        clearErrors("root.server");
        setSubmitSuccess("");

        if (
            preview &&
            admins.some(
            (item) =>
                item.correoAdmin.toLowerCase() === datos.correoAdmin.toLowerCase(),
            )
        ) {
            setError("root.server", {
            type: "server",
            message: "No se pudo completar la operación",
            });
            return;
        }

        onCreate(
            { datos, optimisticId },
            {
            onError: (error) => {
                setError("root.server", { type: "server", message: error.message });
            },
            onSuccess: (created) => {
                reset({ nombreAdmin: "", correoAdmin: "", rolAdmin: "OPERADOR" });
                setSubmitSuccess(`Invitación enviada a ${created.nombreAdmin}.`);
            },
            },
        );
        });
        void submit(event);
    }

    return (
        <Card
        className="min-w-0"
        aria-labelledby="admin-create-heading"
        style={{ padding: spacing.lg, borderColor: colors.borderSubtle }}
        >
        <p className={adminStyles.small}>Alta de personal</p>
        <h2 id="admin-create-heading" className="mt-2 text-xl font-medium">
            Registrar nuevo integrante
        </h2>

        {!canManage ? (
            <Alert className="mt-4" variant="info">
            Tu cuenta tiene permisos de solo lectura. Solo un Administrador de
            empresa puede dar de alta o eliminar integrantes.
            </Alert>
        ) : (
            <form
            onSubmit={handleCreate}
            noValidate
            className="mt-5 grid gap-4"
            aria-busy={isCreating}
            >
            {submitError && <Alert variant="error">{submitError}</Alert>}
            {submitSuccess && <Alert variant="success">{submitSuccess}</Alert>}

            <div>
                <Controller
                control={control}
                name="nombreAdmin"
                render={({ field: input, fieldState }) => (
                    <Input
                    ref={input.ref}
                    id="nuevo-admin-nombre"
                    name={input.name}
                    label="Nombre completo"
                    type="text"
                    value={input.value}
                    onBlur={input.onBlur}
                    onChange={(event) => {
                        input.onChange(event);
                        clearErrors("root.server");
                    }}
                    aria-invalid={Boolean(fieldState.error)}
                    aria-describedby={
                        fieldState.error ? "error-nuevo-admin-nombre" : undefined
                    }
                    placeholder="Ej. Sofía Hernández"
                    />
                )}
                />
                {formState.errors.nombreAdmin?.message && (
                <p
                    id="error-nuevo-admin-nombre"
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-deep"
                >
                    {formState.errors.nombreAdmin.message}
                </p>
                )}
            </div>

            <div>
                <Controller
                control={control}
                name="correoAdmin"
                render={({ field: input, fieldState }) => (
                    <Input
                    ref={input.ref}
                    id="nuevo-admin-correo"
                    name={input.name}
                    label="Correo electrónico"
                    type="email"
                    autoComplete="off"
                    value={input.value}
                    onBlur={input.onBlur}
                    onChange={(event) => {
                        input.onChange(event);
                        clearErrors("root.server");
                    }}
                    aria-invalid={Boolean(fieldState.error)}
                    aria-describedby={
                        fieldState.error ? "error-nuevo-admin-correo" : undefined
                    }
                    placeholder="nombre@empresa.com"
                    />
                )}
                />
                {formState.errors.correoAdmin?.message && (
                <p
                    id="error-nuevo-admin-correo"
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-deep"
                >
                    {formState.errors.correoAdmin.message}
                </p>
                )}
            </div>

            <div>
                <label htmlFor="nuevo-admin-rol" className="block text-sm font-medium">
                Rol asignado
                </label>
                <Controller
                control={control}
                name="rolAdmin"
                render={({ field: select, fieldState }) => (
                    <select
                    ref={select.ref}
                    id="nuevo-admin-rol"
                    name={select.name}
                    value={select.value}
                    onBlur={select.onBlur}
                    onChange={(event) => {
                        select.onChange(event);
                        clearErrors("root.server");
                    }}
                    aria-invalid={Boolean(fieldState.error)}
                    aria-describedby={
                        fieldState.error ? "error-nuevo-admin-rol" : undefined
                    }
                    className={adminStyles.field}
                    >
                    {assignableRoles.map((role) => (
                        <option key={role} value={role}>
                        {roleLabel(role)}
                        </option>
                    ))}
                    </select>
                )}
                />
                {formState.errors.rolAdmin?.message && (
                <p
                    id="error-nuevo-admin-rol"
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-deep"
                >
                    {formState.errors.rolAdmin.message}
                </p>
                )}
            </div>

            <Button
                type="submit"
                onMouseDown={conservarFocoAlPulsar}
                disabled={writesPending}
                loading={isCreating}
            >
                {isCreating ? "Enviando invitación…" : "Registrar integrante"}
            </Button>
            </form>
        )}
        </Card>
    );
}
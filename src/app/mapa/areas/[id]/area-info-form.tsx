"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { FaArrowLeft } from "react-icons/fa6";
import { Button, Input } from "@lenonwolf/scre-design-system";
import { conservarFocoAlPulsar } from "@/components/ui/submit-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusMessage } from "@/components/ui/status-message";
import { failure, messageFor, success } from "@/lib/client/user-messages";
import { prepareAreaImage } from "@/lib/mapas/area-image";
import {
    AREA_DESCRIPTION_MAX_LENGTH,
    AREA_NAME_MAX_LENGTH,
    updateAreaDetails,
} from "@/lib/mapas/area-storage";
import type { AreaRecord } from "@/lib/mapas/types";
import { areaInfoFormSchema } from "@/lib/validation/mapas";
import { AreaImageSection } from "./area-image-section";

export type AreaDetails = Pick<
    AreaRecord,
    "id" | "name" | "description" | "imageDataUrl"
>;

type FormUiState = {
    status: "idle" | "saving" | "saved";
    error: string;
    imageError: string;
    preparingImage: boolean;
    confirmReload: boolean;
};

const INITIAL_UI: FormUiState = {
    status: "idle",
    error: "",
    imageError: "",
    preparingImage: false,
    confirmReload: false,
};

type AreaInfoFormProps = {
    area: AreaDetails;
    backHref?: string;
    onSave?: (details: Omit<AreaDetails, "id">) => Promise<string | null>;
    onReload?: () => Promise<AreaDetails | undefined>;
};

export function AreaInfoForm({
    area,
    backHref = "/mapa",
    onSave,
    onReload,
}: AreaInfoFormProps) {
    const {
        control,
        register,
        handleSubmit,
        reset,
        setValue,
        setError: setFormError,
        clearErrors,
        formState: { errors },
    } = useForm<z.infer<typeof areaInfoFormSchema>>({
        resolver: zodResolver(areaInfoFormSchema),
        defaultValues: {
        name: area.name,
        description: area.description,
        imageDataUrl: area.imageDataUrl,
        },
        mode: "onBlur",
        shouldFocusError: true,
    });

    const [ui, setUi] = useState<FormUiState>(INITIAL_UI);
    const patchUi = (patch: Partial<FormUiState>) =>
        setUi((prev) => ({ ...prev, ...patch }));

    const name = useWatch({ control, name: "name" }) ?? "";
    const description = useWatch({ control, name: "description" }) ?? "";
    const imageDataUrl = useWatch({ control, name: "imageDataUrl" }) ?? null;
    const nameField = register("name");
    const descriptionField = register("description");
    const nameErrorId = useId();
    const descriptionErrorId = useId();
    const saving = ui.status === "saving";

    useEffect(() => {
        reset({
        name: area.name,
        description: area.description,
        imageDataUrl: area.imageDataUrl,
        });
    }, [area.id, area.name, area.description, area.imageDataUrl, reset]);

    const handleSelectFile = async (file: File) => {
        patchUi({ imageError: "", preparingImage: true, status: "idle" });
        try {
        setValue("imageDataUrl", await prepareAreaImage(file), {
            shouldDirty: true,
        });
        } catch (cause) {
        patchUi({
            imageError:
            cause instanceof Error
                ? cause.message
                : "No se pudo procesar la imagen.",
        });
        } finally {
        patchUi({ preparingImage: false });
        }
    };

    const submit = handleSubmit(async (values) => {
        if (ui.preparingImage) return;

        const trimmedName = values.name;
        const trimmedDescription = values.description.trim();
        clearErrors("root.server");
        patchUi({ error: "", status: "saving" });

        if (onSave) {
        try {
            const savedImage = await onSave({
            name: trimmedName,
            description: trimmedDescription,
            imageDataUrl,
            });
            reset({
            name: trimmedName,
            description: trimmedDescription,
            imageDataUrl: savedImage,
            });
            patchUi({ status: "saved" });
        } catch (cause) {
            setFormError("root.server", {
            type: "server",
            message: messageFor(cause, "area-save").text,
            });
            patchUi({ status: "idle" });
        }
        return;
        }

        const result = updateAreaDetails(area.id, {
        name: trimmedName,
        description: trimmedDescription,
        imageDataUrl,
        });

        if (!result.ok) {
        patchUi({ error: result.error, status: "idle" });
        return;
        }

        reset({
        name: trimmedName,
        description: trimmedDescription,
        imageDataUrl,
        });
        patchUi({ status: "saved" });
    });

    const handleConfirmReload = async () => {
        patchUi({ confirmReload: false });
        if (!onReload) return;
        const refreshed = await onReload();
        if (!refreshed) return;
        reset({
        name: refreshed.name,
        description: refreshed.description,
        imageDataUrl: refreshed.imageDataUrl,
        });
        clearErrors();
        patchUi({ error: "", status: "idle" });
    };

    const feedbackError = errors.root?.server?.message ?? ui.error;
    const feedbackMessage = feedbackError
        ? failure(feedbackError)
        : ui.status === "saved"
        ? success(
            onSave
                ? "Información guardada."
                : "Información guardada. Guarda el mapa para confirmar.",
            )
        : null;

    return (
        <div className="mx-auto max-w-5xl px-5 py-7 sm:px-8 sm:py-10">
        <Link
            href={backHref}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-forest bg-sage px-4 py-2 text-sm font-medium transition-colors hover:bg-mint motion-reduce:transition-none"
        >
            <FaArrowLeft aria-hidden="true" />
            {onSave ? "Volver al panel" : "Volver al mapa"}
        </Link>

        <div className="mt-7 grid items-start gap-7 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <AreaImageSection
            areaName={area.name}
            imageDataUrl={imageDataUrl}
            saving={saving}
            preparingImage={ui.preparingImage}
            imageError={ui.imageError}
            onSelectFile={(file) => void handleSelectFile(file)}
            onRemoveImage={() => {
                setValue("imageDataUrl", null, { shouldDirty: true });
                patchUi({ status: "idle" });
            }}
            />

            <form
            noValidate
            onSubmit={submit}
            className="rounded-2xl border border-forest/35 bg-mint/30 p-5 sm:p-6"
            >
            <p className="font-mono text-xs uppercase tracking-widest">
                Área del recinto
            </p>
            <h1 className="mt-3 break-words text-3xl font-medium tracking-tight">
                {name.trim() || area.name}
            </h1>

            <div className="mt-6">
                <Input
                label="Nombre del área"
                {...nameField}
                type="text"
                value={name}
                disabled={saving || ui.preparingImage}
                onChange={(event) => {
                    nameField.onChange(event);
                    clearErrors("root.server");
                    patchUi({ status: "idle", error: "" });
                }}
                maxLength={AREA_NAME_MAX_LENGTH}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? nameErrorId : undefined}
                error={Boolean(errors.name)}
                placeholder="Ej. Recepción"
                />
            </div>
            {errors.name?.message && (
                <p id={nameErrorId} className="field-error" role="alert">
                <span aria-hidden="true">!</span>
                {errors.name.message}
                </p>
            )}

            <label className="mt-5 block text-sm font-medium">
                Descripción
                <textarea
                {...descriptionField}
                value={description}
                disabled={saving}
                onChange={(event) => {
                    descriptionField.onChange(event);
                    clearErrors("root.server");
                    patchUi({ status: "idle" });
                }}
                maxLength={AREA_DESCRIPTION_MAX_LENGTH}
                rows={7}
                aria-invalid={Boolean(errors.description)}
                aria-describedby={
                    errors.description ? descriptionErrorId : undefined
                }
                className="mt-2 w-full resize-y rounded-lg border border-forest bg-sage px-3 py-3 text-sm leading-6 text-deep"
                placeholder="Describe la información relevante de esta área del recinto."
                />
            </label>
            {errors.description?.message && (
                <p id={descriptionErrorId} className="field-error" role="alert">
                <span aria-hidden="true">!</span>
                {errors.description.message}
                </p>
            )}
            <p className="mt-2 text-right text-xs">
                {description.length}/{AREA_DESCRIPTION_MAX_LENGTH}
            </p>

            <StatusMessage message={feedbackMessage} className="mt-4">
                {feedbackError && onReload && (
                <Button
                    type="button"
                    variant="secondary"
                    onClick={() => patchUi({ confirmReload: true })}
                    className="map-feedback-action"
                >
                    Recargar área
                </Button>
                )}
            </StatusMessage>

            {onReload && (
                <ConfirmDialog
                open={ui.confirmReload}
                title="¿Recargar el área?"
                description="Se descartarán los cambios sin guardar y se mostrará la versión guardada del área."
                confirmLabel="Recargar área"
                onCancel={() => patchUi({ confirmReload: false })}
                onConfirm={() => void handleConfirmReload()}
                />
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
                <Button
                type="submit"
                onMouseDown={conservarFocoAlPulsar}
                variant="primary"
                disabled={ui.preparingImage}
                loading={saving}
                >
                Guardar
                </Button>
            </div>
            </form>
        </div>
        </div>
    );
}
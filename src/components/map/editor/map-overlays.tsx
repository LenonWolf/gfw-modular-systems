"use client";

import { useEffect, useId, useRef, type FormEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { AnimatePresence, motion } from "motion/react";
import { FaSheetPlastic } from "react-icons/fa6";
import { Button, Input } from "@lenonwolf/scre-design-system";
import { conservarFocoAlPulsar } from "@/components/ui/submit-button";
import { StatusMessage } from "@/components/ui/status-message";
import { AREA_NAME_MAX_LENGTH } from "@/lib/mapas/area-storage";
import type { DoorPlacementStatus } from "@/lib/mapas/doors";
import type { Tool } from "@/lib/mapas/types";
import { mapAreaNameFormSchema } from "@/lib/validation/mapas";
import type { UserMessage } from "@/lib/client/user-messages";
import {
    SelectionSizeControl,
    type SelectionSizeDraft,
} from "../selection-size-control";
import { ATAJOS_TEXT, DOOR_STATUS_HINTS } from "./map-editor-helpers";

export function ShortcutsPopover({
    open,
    reducedMotion,
    onToggle,
}: {
    open: boolean;
    reducedMotion: boolean;
    onToggle: () => void;
}) {
    return (
        <>
        {/* el contenedor da el fondo sólido: el botón secundario de la biblioteca es transparente */}
        <span className="fixed right-4 top-4 z-20 rounded-md bg-sage shadow-md">
            <Button
            type="button"
            variant="secondary"
            aria-expanded={open}
            onClick={onToggle}
            >
            <span className="hidden sm:inline">
                {open ? "Cerrar documentación" : "Documentación y atajos"}
            </span>
            <span className="sm:hidden">{open ? "Cerrar atajos" : "Atajos"}</span>
            <FaSheetPlastic aria-hidden="true" />
            </Button>
        </span>

        <AnimatePresence initial={false}>
            {open && (
            <motion.div
                key="atajos-panel"
                initial={reducedMotion ? false : { opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                reducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: -8, scale: 0.98 }
                }
                transition={{ duration: reducedMotion ? 0 : 0.18, ease: "easeOut" }}
                className="fixed right-4 top-16 z-10 max-h-[45vh] w-72 overflow-y-auto rounded-xl border border-forest bg-sage/95 p-4 text-deep shadow-xl backdrop-blur-md scrollbar-scre"
            >
                <h2 className="mb-3 border-b border-forest/30 pb-2 text-base font-bold">
                Documentación
                </h2>
                <h3 className="mb-2 text-sm font-semibold">Atajos de teclado</h3>
                <p className="whitespace-pre-line text-sm leading-relaxed text-deep/80">
                {ATAJOS_TEXT}
                </p>
            </motion.div>
            )}
        </AnimatePresence>
        </>
    );
}

export function AreaNameDialog({
    open,
    initialName,
    onClose,
    onSubmitName,
}: {
    open: boolean;
    initialName: string;
    onClose: () => void;
    onSubmitName: (name: string) => { ok: true } | { ok: false; error: string };
}) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const errorId = useId();
    const form = useForm<z.infer<typeof mapAreaNameFormSchema>>({
        resolver: zodResolver(mapAreaNameFormSchema),
        defaultValues: { name: "" },
        mode: "onBlur",
        shouldFocusError: true,
    });
    const { reset, clearErrors, setError, handleSubmit, register, formState } = form;
    const nameField = register("name");
    const nameError = formState.errors.name;

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (open) {
        reset({ name: initialName });
        if (!dialog.open) {
            dialog.showModal();
            requestAnimationFrame(() => {
            inputRef.current?.focus();
            inputRef.current?.select();
            });
        }
        } else {
        reset({ name: "" });
        if (dialog.open) dialog.close();
        }
    }, [open, initialName, reset]);

    const onSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void handleSubmit(({ name }) => {
        const result = onSubmitName(name);
        if (!result.ok) {
            setError(
            "name",
            { type: "server", message: result.error },
            { shouldFocus: true },
            );
            return;
        }
        reset({ name });
        onClose();
        })(event);
    };

    return (
        <dialog
        ref={dialogRef}
        aria-labelledby="area-name-title"
        onClose={onClose}
        className="m-auto w-[min(92vw,460px)] rounded-2xl border border-forest bg-sage p-6 text-deep shadow-2xl backdrop:bg-deep/60"
        >
        <form noValidate onSubmit={onSubmit}>
            <p className="font-mono text-xs uppercase tracking-widest">
            Información del área
            </p>
            <h2 id="area-name-title" className="mt-2 text-2xl font-medium">
            Nombre visible
            </h2>
            <p className="mt-3 text-sm leading-6">
            Este nombre aparecerá sobre la figura. Para editar la descripción y las
            imágenes, abre el panel de áreas del editor.
            </p>

            <div className="mt-5">
            <Input
                label="Nombre del área"
                {...nameField}
                ref={(element) => {
                nameField.ref(element);
                inputRef.current = element;
                }}
                type="text"
                required
                maxLength={AREA_NAME_MAX_LENGTH}
                onChange={(event) => {
                nameField.onChange(event);
                if (nameError) clearErrors("name");
                }}
                aria-invalid={Boolean(nameError)}
                aria-describedby={nameError ? errorId : undefined}
                error={Boolean(nameError)}
                placeholder="Ej. Recepción"
            />
            </div>

            {nameError && (
            <p id={errorId} role="alert" className="field-error">
                <span aria-hidden="true">!</span>
                {nameError.message}
            </p>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button type="button" variant="secondary" onClick={onClose}>
                Cancelar
            </Button>
            <Button
                type="submit"
                onMouseDown={conservarFocoAlPulsar}
                variant="primary"
            >
                Guardar
            </Button>
            </div>
        </form>
        </dialog>
    );
}

export function MapStatusBar({
    tool,
    draftLength,
    doorPreviewStatus,
    doorMessage,
    unionMessage,
    sizeMessage,
    currentWidth,
    currentHeight,
    sizeDraft,
    selectedCount,
    onSizeDraftChange,
    onApplySize,
}: {
    tool: Tool;
    draftLength: number;
    doorPreviewStatus?: DoorPlacementStatus;
    doorMessage: UserMessage | null;
    unionMessage: UserMessage | null;
    sizeMessage: UserMessage | null;
    currentWidth: number | null;
    currentHeight: number | null;
    sizeDraft: SelectionSizeDraft;
    selectedCount: number;
    onSizeDraftChange: (draft: SelectionSizeDraft) => void;
    onApplySize: (draft: SelectionSizeDraft) => boolean;
}) {
    const doorHint =
        doorPreviewStatus && doorPreviewStatus !== "valid"
        ? DOOR_STATUS_HINTS[doorPreviewStatus]
        : null;

    return (
        <>
        {tool !== "select" && (
            <p className="mt-2 max-w-[800px] text-sm text-zinc-600">
            {tool === "polygon"
                ? "Clic para añadir puntos · doble clic o Enter para cerrar · Esc para cancelar"
                : tool === "line"
                ? draftLength === 0
                    ? "Haz clic para fijar el inicio de la línea · Esc para cancelar"
                    : "Haz clic para fijar el final de la línea · Esc para cancelar"
                : tool === "door"
                    ? "Haz clic dentro de una figura cerrada o junto a su borde para colocar la puerta · Alt+clic sobre una puerta la elimina · Esc para salir"
                    : tool === "add-node"
                    ? "Haz clic sobre una arista para insertar un nodo · Esc para salir"
                    : `Haz clic en el mapa para colocar el ${
                        tool === "square" ? "cuadrado" : "triángulo"
                        } · Esc para cancelar`}
            </p>
        )}

        {tool === "door" && doorHint && (
            <p
            role="status"
            className="mt-1 flex max-w-[800px] items-center gap-2 rounded-lg border border-error-border bg-error-surface px-3 py-1 text-sm text-error-text"
            >
            <span aria-hidden="true">!</span>
            {doorHint}
            </p>
        )}

        {tool === "door" && (
            <StatusMessage message={doorMessage} className="mt-2 max-w-[800px]" />
        )}

        <StatusMessage message={unionMessage} className="mt-2 max-w-[800px]" />

        <SelectionSizeControl
            currentWidth={currentWidth}
            currentHeight={currentHeight}
            draft={sizeDraft}
            disabled={selectedCount === 0}
            onDraftChange={onSizeDraftChange}
            onSubmit={onApplySize}
        />

        <StatusMessage message={sizeMessage} className="mt-2 max-w-[800px]" />

        {tool === "select" && (
            <p className="mt-2 max-w-[800px] text-sm text-zinc-600">
            {selectedCount > 1
                ? `${selectedCount} figuras seleccionadas · arrastra para mover el grupo · U para unir · Alt para giro libre · Supr para borrar · Clic derecho+arrastrar para mover el mapa`
                : selectedCount === 1
                ? "Arrastra el tirador superior para girar · Alt para giro libre · [ ] pasos de 15° · Shift/Ctrl+clic para multiselección · Doble clic en una puerta cambia su sentido · Alt+clic en una puerta la elimina · Clic derecho+arrastrar para mover el mapa"
                : "Arrastra en el vacío para seleccionar varias figuras · Shift/Ctrl+clic para sumar · Clic derecho+arrastrar para mover el mapa · Rueda para zoom"}
            </p>
        )}
        </>
    );
}
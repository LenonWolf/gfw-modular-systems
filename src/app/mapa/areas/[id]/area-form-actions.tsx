"use client";

import { Button } from "@lenonwolf/scre-design-system";
import { conservarFocoAlPulsar } from "@/components/ui/submit-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusMessage } from "@/components/ui/status-message";
import { failure, success } from "@/lib/client/user-messages";

// Resultado del guardado, recarga de la versión guardada (con confirmación) y botón Guardar
export function AreaFormActions({
    feedbackError,
    saved,
    savesToServer,
    canReload,
    confirmReload,
    preparingImage,
    saving,
    onAskReload,
    onCancelReload,
    onConfirmReload,
}: {
    feedbackError: string | undefined;
    saved: boolean;
    savesToServer: boolean;
    canReload: boolean;
    confirmReload: boolean;
    preparingImage: boolean;
    saving: boolean;
    onAskReload: () => void;
    onCancelReload: () => void;
    onConfirmReload: () => void;
}) {
    const feedbackMessage = feedbackError
        ? failure(feedbackError)
        : saved
        ? success(
            savesToServer
                ? "Información guardada."
                : "Información guardada. Guarda el mapa para confirmar.",
            )
        : null;

    return (
        <>
        <StatusMessage message={feedbackMessage} className="mt-4">
            {feedbackError && canReload && (
            <Button
                type="button"
                variant="secondary"
                onClick={() => onAskReload()}
                className="map-feedback-action"
            >
                Recargar área
            </Button>
            )}
        </StatusMessage>

        {canReload && (
            <ConfirmDialog
            open={confirmReload}
            title="¿Recargar el área?"
            description="Se descartarán los cambios sin guardar y se mostrará la versión guardada del área."
            confirmLabel="Recargar área"
            onCancel={() => onCancelReload()}
            onConfirm={() => onConfirmReload()}
            />
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button
            type="submit"
            onMouseDown={conservarFocoAlPulsar}
            variant="primary"
            disabled={preparingImage}
            loading={saving}
            >
            Guardar
            </Button>
        </div>
        </>
    );
}

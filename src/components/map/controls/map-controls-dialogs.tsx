"use client";

import { Alert, Button } from "@lenonwolf/scre-design-system";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { UserMessage } from "@/lib/client/user-messages";
import type { ConfirmAction } from "./map-controls-reducer";

type MapFeedbackAlertsProps = {
    message: UserMessage;
    loading: boolean;
    busy: boolean;
    loadFailed: boolean;
    needsLogin: boolean;
    onRetryInit: () => void;
    onRetryOperation: () => void;
    listError: UserMessage | null;
    listNeedsLogin: boolean;
    listFetching: boolean;
    onRetryList: () => void;
};

export function MapFeedbackAlerts({
    message,
    loading,
    busy,
    loadFailed,
    needsLogin,
    onRetryInit,
    onRetryOperation,
    listError,
    listNeedsLogin,
    listFetching,
    onRetryList,
}: MapFeedbackAlertsProps) {
    return (
        <>
        <Alert
            className="map-feedback"
            variant={
            message.tone === "error"
                ? "error"
                : message.tone === "success"
                ? "success"
                : "info"
            }
        >
            {message.text}
            {loadFailed && (
            <Button
                type="button"
                variant="secondary"
                className="map-feedback-action"
                disabled={loading || busy}
                onClick={onRetryInit}
            >
                Reintentar carga
            </Button>
            )}
            {!loadFailed &&
            message.tone === "error" &&
            message.action === "retry" && (
                <Button
                type="button"
                variant="secondary"
                className="map-feedback-action"
                disabled={busy}
                onClick={onRetryOperation}
                >
                Reintentar
                </Button>
            )}
            {needsLogin && (
            <a href="/iniciar-sesion" className="map-feedback-action">
                Iniciar sesión
            </a>
            )}
        </Alert>

        {listError && (
            <Alert className="map-feedback" variant="error">
            {listError.text}
            {listNeedsLogin && (
                <a href="/iniciar-sesion" className="map-feedback-action">
                Iniciar sesión
                </a>
            )}
            <Button
                type="button"
                variant="secondary"
                className="map-feedback-action"
                disabled={listFetching || busy}
                onClick={onRetryList}
            >
                Reintentar lista
            </Button>
            </Alert>
        )}
        </>
    );
}

type MapConfirmDialogsProps = {
    confirming: ConfirmAction;
    onCancel: () => void;
    onConfirmNew: () => void;
    onConfirmLoad: () => void;
    onConfirmDelete: () => void;
};

export function MapConfirmDialogs({
    confirming,
    onCancel,
    onConfirmNew,
    onConfirmLoad,
    onConfirmDelete,
}: MapConfirmDialogsProps) {
    return (
        <>
        <ConfirmDialog
            open={confirming === "new"}
            title="¿Crear un mapa nuevo?"
            description="Los cambios sin guardar del mapa actual se descartarán. Guarda el mapa antes si quieres conservarlos."
            confirmLabel="Crear mapa nuevo"
            onCancel={onCancel}
            onConfirm={onConfirmNew}
        />
        <ConfirmDialog
            open={confirming === "load"}
            title="¿Abrir el mapa guardado?"
            description="Se abrirá la versión guardada del mapa elegido y se descartará el borrador actual."
            confirmLabel="Abrir mapa"
            onCancel={onCancel}
            onConfirm={onConfirmLoad}
        />
        <ConfirmDialog
            open={confirming === "delete"}
            title="¿Eliminar el mapa guardado?"
            description="Se eliminará permanentemente este mapa con sus figuras, áreas e imágenes. Si es el mapa abierto, se empezará uno nuevo sin guardar. Esta acción no se puede deshacer."
            confirmLabel="Eliminar mapa"
            onCancel={onCancel}
            onConfirm={onConfirmDelete}
        />
        </>
    );
}
"use client";

import { useEffect, useRef } from "react";
import { Alert, Modal } from "@lenonwolf/scre-design-system";
import { Icon } from "@/components/onboarding/visuals";
import type { PanelAdmin } from "../panel-data";

type AdminDeleteModalProps = {
    target: PanelAdmin | null;
    isDeleting: boolean;
    error: string;
    onClose: () => void;
    onConfirm: () => void;
};

export function AdminDeleteModal({
    target,
    isDeleting,
    error,
    onClose,
    onConfirm,
}: AdminDeleteModalProps) {
    const modalRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!target) return;
        modalRef.current
        ?.querySelector<HTMLButtonElement>("button")
        ?.focus({ preventScroll: true });
    }, [target]);

    return (
        <div ref={modalRef}>
        <Modal
            isOpen={Boolean(target)}
            onClose={onClose}
            onConfirm={isDeleting ? undefined : onConfirm}
            title={target ? `¿Eliminar a ${target.nombreAdmin}?` : ""}
            confirmText={isDeleting ? "Eliminando…" : "Confirmar eliminación"}
            cancelText="Cancelar"
            className="max-w-md"
            aria-busy={isDeleting}
        >
            {target && (
            <div>
                <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest">
                <Icon name="shield" />
                <span>Confirmar baja</span>
                </div>
                <p className="mt-3 text-sm leading-6">
                Esta acción revocará de inmediato el acceso de{" "}
                <strong className="break-all">{target.correoAdmin}</strong> a la
                organización.
                </p>
                {error && (
                <Alert className="mt-4" variant="error">
                    {error}
                </Alert>
                )}
            </div>
            )}
        </Modal>
        </div>
    );
}
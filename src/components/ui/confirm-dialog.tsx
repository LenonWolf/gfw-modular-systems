"use client";
import { useEffect, useId, useRef } from "react";
import { Modal } from "@lenonwolf/scre-design-system";

// Confirmación sobre el Modal de la biblioteca: atrapa el foco, cierra con Escape o clic fuera
// (las dos cuentan como cancelar) y devuelve el foco al control que lo abrió.
export function ConfirmDialog({ open, title, description, confirmLabel, cancelLabel = "Cancelar", onConfirm, onCancel }: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const confirmed = useRef(false);
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return;
    confirmed.current = false;
    // el pie del Modal pone "Cancelar" primero: la acción segura recibe el foco inicial
    wrapper.current?.querySelector<HTMLButtonElement>("[role=dialog] button")?.focus({ preventScroll: true });
  }, [open]);

  const confirm = () => {
    // un doble clic no debe ejecutar la acción dos veces
    if (confirmed.current) return;
    confirmed.current = true;
    onConfirm();
  };

  return <div ref={wrapper}>
    <Modal isOpen={open} title={title} confirmText={confirmLabel} cancelText={cancelLabel}
      onConfirm={confirm} onClose={onCancel} aria-describedby={descriptionId} className="w-[min(92vw,420px)]">
      <p id={descriptionId} className="text-sm leading-6">{description}</p>
    </Modal>
  </div>;
}

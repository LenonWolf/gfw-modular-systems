"use client";
import { useEffect, useId, useRef } from "react";

// Confirmación accesible sobre <dialog>: showModal() atrapa el foco y Escape cierra.
// El foco inicial va a la acción segura y, al cerrar, vuelve al control que abrió el diálogo.
export function ConfirmDialog({ open, title, description, confirmLabel, cancelLabel = "Cancelar", onConfirm, onCancel }: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const confirmed = useRef(false);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      confirmed.current = false;
      node.showModal();
      cancel.current?.focus();
    } else if (!open && node.open) node.close();
  }, [open]);

  const handleClose = () => {
    opener.current?.focus();
    if (!confirmed.current) onCancel();
  };

  return <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={descriptionId} onClose={handleClose}
    className="m-auto w-[min(92vw,420px)] rounded-2xl border border-forest bg-sage p-6 text-deep shadow-xl backdrop:bg-deep/70">
    <h2 id={titleId} className="text-lg font-medium">{title}</h2>
    <p id={descriptionId} className="mt-3 text-sm leading-6">{description}</p>
    <div className="mt-6 flex flex-wrap justify-end gap-3">
      <button ref={cancel} type="button" onClick={() => dialog.current?.close()}
        className="min-h-11 rounded-lg border border-forest bg-transparent px-4 py-2 text-sm text-deep transition-colors hover:bg-mint motion-reduce:transition-none">{cancelLabel}</button>
      <button type="button" onClick={() => { confirmed.current = true; dialog.current?.close(); onConfirm(); }}
        className="min-h-11 rounded-lg border border-forest bg-forest px-4 py-2 text-sm font-medium text-mint transition-colors hover:bg-deep motion-reduce:transition-none">{confirmLabel}</button>
    </div>
  </dialog>;
}

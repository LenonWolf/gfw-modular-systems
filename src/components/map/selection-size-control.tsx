"use client";

import { useId, type FormEvent } from "react";
import { MIN_RESIZE_SIZE } from "../../lib/mapas/resize";

export type SelectionSizeDraft = { width: string; height: string };

export function SelectionSizeControl({
  currentWidth,
  currentHeight,
  draft,
  disabled = false,
  onDraftChange,
  onSubmit,
}: {
  currentWidth: number | null;
  currentHeight: number | null;
  draft: SelectionSizeDraft;
  disabled?: boolean;
  onDraftChange: (draft: SelectionSizeDraft) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const id = useId();
  const currentId = `${id}-current`;
  const hintId = `${id}-hint`;
  const hasSize = currentWidth !== null && currentHeight !== null;

  return (
    <section
      aria-label="Tamaño de la selección"
      className="mt-2 w-[min(92vw,560px)] rounded-lg border border-forest bg-mint p-3 text-deep shadow-sm"
    >
      <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
        <div className="min-w-[140px] flex-1">
          <p className="font-mono text-xs uppercase tracking-widest text-deep">
            Tamaño (px)
          </p>
          <p id={currentId} className="mt-1 text-xs text-deep/80">
            {hasSize
              ? `Actual: ${Math.round(currentWidth)} × ${Math.round(currentHeight)} px`
              : "Sin selección"}
          </p>
        </div>

        <label className="flex flex-col gap-1 text-xs font-medium" htmlFor={`${id}-width`}>
          Ancho (X)
          <input
            id={`${id}-width`}
            type="number"
            inputMode="numeric"
            min={MIN_RESIZE_SIZE}
            step={1}
            required
            disabled={disabled}
            value={draft.width}
            onChange={(event) => onDraftChange({ ...draft, width: event.target.value })}
            aria-describedby={`${currentId} ${hintId}`}
            className="min-h-11 w-24 rounded-lg border border-forest bg-sage px-3 py-2 text-sm text-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
          />
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium" htmlFor={`${id}-height`}>
          Alto (Y)
          <input
            id={`${id}-height`}
            type="number"
            inputMode="numeric"
            min={MIN_RESIZE_SIZE}
            step={1}
            required
            disabled={disabled}
            value={draft.height}
            onChange={(event) => onDraftChange({ ...draft, height: event.target.value })}
            aria-describedby={`${currentId} ${hintId}`}
            className="min-h-11 w-24 rounded-lg border border-forest bg-sage px-3 py-2 text-sm text-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
          />
        </label>

        <button
          type="submit"
          disabled={disabled}
          className="min-h-11 rounded-lg bg-forest px-4 py-2 text-sm font-medium text-mint transition-colors enabled:hover:bg-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
        >
          Aplicar tamaño
        </button>

        <p id={hintId} className="w-full text-xs text-deep/80">
          La selección se escala desde su esquina superior izquierda.
        </p>
      </form>
    </section>
  );
}

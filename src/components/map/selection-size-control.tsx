"use client";

import { useEffect, useId } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { MIN_RESIZE_SIZE } from "../../lib/mapas/resize";
import { selectionSizeSchema } from "@/lib/validation/mapas";

export type SelectionSizeDraft = { width: string; height: string };
type SelectionSizeValues = z.infer<typeof selectionSizeSchema>;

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
  onSubmit: (draft: SelectionSizeDraft) => boolean | void;
}) {
  const id = useId();
  const currentId = `${id}-current`;
  const hintId = `${id}-hint`;
  const widthErrorId = `${id}-width-error`;
  const heightErrorId = `${id}-height-error`;
  const hasSize = currentWidth !== null && currentHeight !== null;
  const {
    control,
    getValues,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SelectionSizeValues>({
    resolver: zodResolver(selectionSizeSchema),
    defaultValues: draft,
    shouldFocusError: true,
  });

  useEffect(() => {
    reset({ width: draft.width, height: draft.height });
  }, [draft.width, draft.height, reset]);

  const submit = handleSubmit((values) => {
    if (onSubmit(values) !== false) reset(values);
  });

  return (
    <section
      aria-label="Tamaño de la selección"
      className="mt-2 w-[min(92vw,560px)] rounded-lg border border-forest bg-mint p-3 text-deep shadow-sm"
    >
      <form onSubmit={submit} noValidate className="flex flex-wrap items-end gap-3">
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
          <Controller
            name="width"
            control={control}
            render={({ field }) => (
              <input
                {...field}
                id={`${id}-width`}
                type="number"
                inputMode="numeric"
                min={MIN_RESIZE_SIZE}
                step={1}
                disabled={disabled}
                aria-invalid={Boolean(errors.width)}
                aria-describedby={[currentId, hintId, errors.width ? widthErrorId : ""].filter(Boolean).join(" ")}
                className="min-h-11 w-24 rounded-lg border border-forest bg-sage px-3 py-2 text-sm text-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                onChange={(event) => {
                  field.onChange(event);
                  onDraftChange({ width: event.target.value, height: getValues("height") });
                }}
              />
            )}
          />
        </label>
        {errors.width?.message && (
          <p id={widthErrorId} className="field-error w-full" role="alert">
            <span aria-hidden="true">!</span>
            {errors.width.message}
          </p>
        )}

        <label className="flex flex-col gap-1 text-xs font-medium" htmlFor={`${id}-height`}>
          Alto (Y)
          <Controller
            name="height"
            control={control}
            render={({ field }) => (
              <input
                {...field}
                id={`${id}-height`}
                type="number"
                inputMode="numeric"
                min={MIN_RESIZE_SIZE}
                step={1}
                disabled={disabled}
                aria-invalid={Boolean(errors.height)}
                aria-describedby={[currentId, hintId, errors.height ? heightErrorId : ""].filter(Boolean).join(" ")}
                className="min-h-11 w-24 rounded-lg border border-forest bg-sage px-3 py-2 text-sm text-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                onChange={(event) => {
                  field.onChange(event);
                  onDraftChange({ width: getValues("width"), height: event.target.value });
                }}
              />
            )}
          />
        </label>
        {errors.height?.message && (
          <p id={heightErrorId} className="field-error w-full" role="alert">
            <span aria-hidden="true">!</span>
            {errors.height.message}
          </p>
        )}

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

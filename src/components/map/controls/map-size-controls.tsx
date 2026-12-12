"use client";

import type { FormEvent } from "react";
import { Controller, type Control } from "react-hook-form";
import type { z } from "zod";
import { Button, Input } from "@lenonwolf/scre-design-system";
import { conservarFocoAlPulsar } from "@/components/ui/submit-button";
import {
    MAP_SIZE_MAX,
    MAP_SIZE_MIN,
    MAP_SIZE_PRESETS,
    type MapSize,
} from "@/lib/mapas/size";
import type { mapCustomSizeSchema } from "@/lib/validation/mapas";

export type SizeFormInput = z.input<typeof mapCustomSizeSchema>;
export type SizeFormOutput = z.output<typeof mapCustomSizeSchema>;

export const sizeValues = (value: MapSize): SizeFormInput => ({
    width: String(value.width),
    height: String(value.height),
});

type MapSizeControlsProps = {
    disabled: boolean;
    customMode: boolean;
    presetId?: string;
    sizeControl: Control<SizeFormInput, unknown, SizeFormOutput>;
    onChangePreset: (id: string) => void;
    onSubmitCustomSize: (event: FormEvent<HTMLFormElement>) => void;
};

export function MapSizeControls({
    disabled,
    customMode,
    presetId,
    sizeControl,
    onChangePreset,
    onSubmitCustomSize,
}: MapSizeControlsProps) {
    return (
        <>
        <div className="map-size-control">
            <label htmlFor="map-size">Tamaño del mapa</label>
            <select
            id="map-size"
            aria-label="Tamaño del mapa"
            disabled={disabled}
            value={customMode ? "custom" : (presetId ?? "custom")}
            onChange={(event) => onChangePreset(event.target.value)}
            >
            {(["Pantalla", "Papel"] as const).map((group) => (
                <optgroup key={group} label={group}>
                {MAP_SIZE_PRESETS.filter((preset) => preset.group === group).map(
                    (preset) => (
                    <option key={preset.id} value={preset.id}>
                        {preset.label}
                    </option>
                    ),
                )}
                </optgroup>
            ))}
            <option value="custom">Personalizado</option>
            </select>
        </div>

        {(customMode || !presetId) && (
            <form
            className="map-size-custom"
            noValidate
            onSubmit={onSubmitCustomSize}
            >
            {(
                [
                ["width", "Ancho (px)", "Ancho del mapa"],
                ["height", "Alto (px)", "Alto del mapa"],
                ] as const
            ).map(([name, label, accessibleName]) => (
                <Controller
                key={name}
                control={sizeControl}
                name={name}
                render={({ field, fieldState }) => (
                    <label>
                    {label}
                    <Input
                        ref={field.ref}
                        aria-label={accessibleName}
                        type="number"
                        inputMode="numeric"
                        min={MAP_SIZE_MIN}
                        max={MAP_SIZE_MAX}
                        step={1}
                        disabled={disabled}
                        value={field.value}
                        onBlur={field.onBlur}
                        error={fieldState.error?.message}
                        onChange={(event) => field.onChange(event.target.value)}
                    />
                    </label>
                )}
                />
            ))}
            <Button
                type="submit"
                onMouseDown={conservarFocoAlPulsar}
                variant="secondary"
                disabled={disabled}
            >
                Aplicar tamaño
            </Button>
            </form>
        )}
        </>
    );
}
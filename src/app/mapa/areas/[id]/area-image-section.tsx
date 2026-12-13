"use client";

import Image from "next/image";
import { useRef, type ChangeEvent } from "react";
import { FaImage, FaTrashCan } from "react-icons/fa6";
import { Button } from "@lenonwolf/scre-design-system";
import { CompassRose } from "@/components/map/compass-rose";
import { StatusMessage } from "@/components/ui/status-message";
import { failure } from "@/lib/client/user-messages";

type AreaImageSectionProps = {
    areaName: string;
    imageDataUrl: string | null;
    saving: boolean;
    preparingImage: boolean;
    imageError: string;
    onSelectFile: (file: File) => void;
    onRemoveImage: () => void;
};

export function AreaImageSection({
    areaName,
    imageDataUrl,
    saving,
    preparingImage,
    imageError,
    onSelectFile,
    onRemoveImage,
}: AreaImageSectionProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file) onSelectFile(file);
    };

    return (
        <section aria-label="Imagen del área">
        <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-forest bg-mint/40">
            {imageDataUrl ? (
            <Image
                src={imageDataUrl}
                alt={`Imagen de ${areaName}`}
                fill
                unoptimized
                sizes="(max-width: 1024px) 100vw, 560px"
                className="object-cover"
            />
            ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
                <FaImage className="h-10 w-10" aria-hidden="true" />
                <p className="text-sm font-medium">Sin imagen del recinto</p>
                <p className="text-xs leading-6">
                Añade una fotografía para acompañar la información del área.
                </p>
            </div>
            )}
            <div className="absolute right-3 top-3 z-10 rounded-full border border-forest bg-deep/90 p-1 shadow-md">
            <CompassRose size={48} />
            </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
            type="button"
            variant="secondary"
            disabled={saving}
            loading={preparingImage}
            onClick={() => fileInputRef.current?.click()}
            >
            {imageDataUrl ? "Cambiar imagen" : "Añadir imagen"}
            </Button>
            {imageDataUrl && (
            <Button
                type="button"
                variant="secondary"
                disabled={saving || preparingImage}
                onClick={onRemoveImage}
            >
                <FaTrashCan aria-hidden="true" />
                Quitar imagen
            </Button>
            )}
            <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            disabled={saving || preparingImage}
            className="sr-only"
            aria-label="Seleccionar imagen del recinto"
            />
        </div>
        <p className="mt-2 text-xs leading-6">
            PNG, JPEG o WebP. Hasta 2 MiB. La imagen se ajusta automáticamente.
        </p>
        <StatusMessage
            message={imageError ? failure(imageError) : null}
            className="mt-3"
        />
        </section>
    );
}
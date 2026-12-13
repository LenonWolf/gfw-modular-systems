"use client";

import { useEffect, useState } from "react";

// Carga una imagen del navegador para dibujarla en Konva. Si cambia src antes de que
// termine la carga anterior, el resultado viejo se descarta. Con src vacío se conserva
// la última imagen: quien la usa decide si dibujarla.
export function useHtmlImage(src: string | null) {
    const [image, setImage] = useState<HTMLImageElement | null>(null);

    useEffect(() => {
        if (!src) return;
        let active = true;
        const next = new window.Image();
        next.onload = () => {
        if (active) setImage(next);
        };
        next.onerror = () => {
        if (active) setImage(null);
        };
        next.src = src;
        return () => {
        active = false;
        };
    }, [src]);

    return image;
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@lenonwolf/scre-design-system";
import { SOPORTE_CORREO, SOPORTE_NOTA } from "@/lib/site-info";

export function SupportContact() {
    const [abierto, setAbierto] = useState(false);
    const botonRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (!abierto) return;
        const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
            setAbierto(false);
            botonRef.current?.focus();
        }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [abierto]);

    return (
        <div className="text-sm text-deep">
        ¿Problemas para iniciar sesión?{" "}
        <Button
            ref={botonRef}
            type="button"
            variant="secondary"
            style={{ minHeight: "44px", padding: "8px 12px", fontSize: "12px" }}
            aria-expanded={abierto}
            aria-controls="soporte-panel"
            onClick={() => setAbierto((prev) => !prev)}
        >
            Contactar soporte
        </Button>
        {abierto && (
            <div
            id="soporte-panel"
            className="mt-1 rounded border border-forest bg-sage p-3 text-xs leading-relaxed"
            >
            <p className="font-semibold">Soporte</p>
            <a
                href={`mailto:${SOPORTE_CORREO}`}
                className="break-all font-mono text-[12px] underline underline-offset-2"
            >
                {SOPORTE_CORREO}
            </a>
            <p className="mt-1">{SOPORTE_NOTA}</p>
            </div>
        )}
        </div>
    );
}
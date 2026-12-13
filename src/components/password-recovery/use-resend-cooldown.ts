"use client";

import { useCallback, useEffect, useState } from "react";
import { COOLDOWN_REENVIO_SEGUNDOS } from "@/lib/contracts/password-recovery";

export function formatoTiempo(segundos: number) {
    return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;
}

export function useResendCooldown(inicial = COOLDOWN_REENVIO_SEGUNDOS) {
    // el código acaba de enviarse al llegar a esta pantalla, por eso la espera empieza completa
    // espera y reenviado cambian juntos al reenviar: un solo estado
    const [{ espera, reenviado }, setCooldown] = useState({ espera: inicial, reenviado: false });

    useEffect(() => {
        if (espera <= 0) return;
        const id = setTimeout(() => setCooldown((s) => ({ ...s, espera: s.espera - 1 })), 1000);
        return () => clearTimeout(id);
    }, [espera]);

    const reiniciarEspera = useCallback(() => {
        setCooldown({ espera: inicial, reenviado: true });
    }, [inicial]);

    // el aviso se deriva del estado: los lectores de pantalla solo oyen cuando cambia
    // (al reenviar y al quedar disponible otra vez), no cada segundo de la cuenta regresiva
    const aviso = !reenviado
        ? ""
        : espera > 0
        ? `Si el correo está registrado, enviamos un código nuevo. Podrás reenviar de nuevo en ${inicial} segundos.`
        : "Ya puedes reenviar el código.";

    return { espera, aviso, reiniciarEspera };
}
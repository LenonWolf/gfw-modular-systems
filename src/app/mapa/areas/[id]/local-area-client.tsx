"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { FaArrowLeft } from "react-icons/fa6";
import {
    getAreaStorageSnapshot,
    parseAreaStorageSnapshot,
    subscribeAreaStorage,
    } from "@/lib/mapas/area-storage";
import { AreaInfoForm } from "./area-info-form";

export function LocalAreaInfoClient({ areaId }: { areaId: string }) {
    const snapshot = useSyncExternalStore(
        subscribeAreaStorage,
        getAreaStorageSnapshot,
        () => null,
    );
    const area = useMemo(
        () =>
        parseAreaStorageSnapshot(snapshot).find((item) => item.id === areaId) ??
        null,
        [areaId, snapshot],
    );

    if (snapshot === null) {
        return (
        <div className="mx-auto max-w-5xl px-5 py-10">
            <p role="status" className="text-sm">
            Cargando información del área…
            </p>
        </div>
        );
    }

    if (!area) {
        return (
        <div className="mx-auto flex min-h-svh max-w-xl flex-col justify-center px-5 py-10">
            <p className="font-mono text-xs uppercase tracking-widest">
            Información del área
            </p>
            <h1 className="mt-3 text-3xl font-medium">Área no encontrada</h1>
            <p className="mt-4 text-sm leading-7">
            Esta área no está disponible en este navegador. Puede haber sido
            eliminada o creada en otro dispositivo.
            </p>
            <Link
            href="/mapa"
            className="mt-7 inline-flex min-h-11 w-fit items-center gap-2 rounded-lg bg-forest px-5 py-2 font-medium text-mint transition-colors hover:bg-deep motion-reduce:transition-none"
            >
            <FaArrowLeft aria-hidden="true" />
            Volver al mapa
            </Link>
        </div>
        );
    }

    return <AreaInfoForm key={area.id} area={area} />;
}
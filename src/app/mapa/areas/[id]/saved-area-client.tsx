"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@lenonwolf/scre-design-system";
import { StatusMessage } from "@/components/ui/status-message";
import { failure, messageFor, progress } from "@/lib/client/user-messages";
import type { SavedArea } from "@/lib/contracts/areas";
import { api, imagePath } from "@/lib/mapas/cloud";
import { queryKeys } from "@/lib/query/query-keys";
import { AreaInfoForm, type AreaDetails } from "./area-info-form";

function toAreaDetails(record: SavedArea): AreaDetails {
    return {
        id: record.idArea,
        name: record.nombre,
        description: record.descripcion,
        imageDataUrl: record.imagen
        ? `/api/mapas/imagen?path=${encodeURIComponent(record.imagen)}`
        : null,
    };
}

export function SavedAreaInfoClient({
    areaId,
    mapId,
}: {
    areaId: string;
    mapId: string;
}) {
    const endpoint = `/api/mapas/${encodeURIComponent(mapId)}/areas/${encodeURIComponent(areaId)}`;
    const backHref = `/panel?mapa=${encodeURIComponent(mapId)}&area=${encodeURIComponent(areaId)}`;
    const queryClient = useQueryClient();
    const areaQueryKey = queryKeys.areas.detail(mapId, areaId);

    const {
        data: record,
        error: loadError,
        isPending,
        isError,
        refetch,
    } = useQuery({
        queryKey: areaQueryKey,
        queryFn: () => api<SavedArea>(endpoint),
    });

    const saveMutation = useMutation({
        mutationFn: async (details: Omit<AreaDetails, "id">) => {
        if (!record) {
            throw new Error("La información del área aún no está disponible.");
        }
        const imagen = await imagePath(details.imageDataUrl);
        const updated = await api<SavedArea>(endpoint, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
            nombre: details.name,
            descripcion: details.description,
            imagen,
            version: record.version,
            }),
        });
        return {
            record: updated,
            imageDataUrl: updated.imagen
            ? `/api/mapas/imagen?path=${encodeURIComponent(updated.imagen)}`
            : null,
        };
        },
        onSuccess: ({ record: updated }) => {
        queryClient.setQueryData(areaQueryKey, updated);
        },
        onSettled: async () => {
        await queryClient.invalidateQueries({ queryKey: areaQueryKey });
        },
    });

    if (!record) {
        return (
        <div
            className="mx-auto max-w-5xl px-5 py-10 text-deep"
            aria-busy={isPending}
        >
            <Link
            href={backHref}
            className="inline-flex min-h-11 items-center rounded-lg border border-forest px-4 py-2 text-sm hover:bg-mint motion-reduce:transition-none"
            >
            Volver al panel
            </Link>
            <StatusMessage
            className="mt-6"
            message={
                isError
                ? failure(messageFor(loadError, "area-load").text)
                : progress("Cargando información del área…")
            }
            >
            {isError && (
                <Button
                type="button"
                variant="secondary"
                onClick={() => void refetch()}
                className="map-feedback-action"
                >
                Reintentar
                </Button>
            )}
            </StatusMessage>
        </div>
        );
    }

    return (
        <AreaInfoForm
        area={toAreaDetails(record)}
        backHref={backHref}
        onSave={async (details) =>
            (await saveMutation.mutateAsync(details)).imageDataUrl
        }
        onReload={async () => {
            const result = await refetch();
            if (result.isError || !result.data) return;
            return toAreaDetails(result.data);
        }}
        />
    );
}
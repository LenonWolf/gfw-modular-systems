"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useMemo,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { FaArrowLeft, FaImage, FaTrashCan } from "react-icons/fa6";
import { CompassRose } from "@/components/map/compass-rose";
import { StatusMessage } from "@/components/ui/status-message";
import { failure, messageFor, progress, success } from "@/lib/client/user-messages";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  AREA_DESCRIPTION_MAX_LENGTH,
  AREA_NAME_MAX_LENGTH,
  getAreaStorageSnapshot,
  parseAreaStorageSnapshot,
  subscribeAreaStorage,
  updateAreaDetails,
} from "../../../../lib/mapas/area-storage";
import { prepareAreaImage } from "../../../../lib/mapas/area-image";
import type { AreaRecord } from "../../../../lib/mapas/types";
import { api, imagePath } from "../../../../lib/mapas/cloud";
import type { SavedArea } from "@/lib/contracts/areas";
import { queryKeys } from "@/lib/query/query-keys";
import { areaInfoFormSchema } from "@/lib/validation/mapas";

type SaveStatus = "idle" | "saving" | "saved";

export function AreaInfoClient({ areaId, mapId }: { areaId: string; mapId?: string }) {
  return mapId ? <SavedAreaInfoClient key={`${mapId}/${areaId}`} areaId={areaId} mapId={mapId} /> : <LocalAreaInfoClient areaId={areaId} />;
}

function SavedAreaInfoClient({ areaId, mapId }: { areaId: string; mapId: string }) {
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
      if (!record) throw new Error("La información del área aún no está disponible.");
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
  if (!record) return <div className="mx-auto max-w-5xl px-5 py-10 text-deep" aria-busy={isPending}>
    <Link href={backHref} className="inline-flex min-h-11 items-center rounded-lg border border-forest px-4 py-2 text-sm hover:bg-mint motion-reduce:transition-none">Volver al panel</Link>
    <StatusMessage className="mt-6" message={isError ? failure(messageFor(loadError, "area-load").text) : progress("Cargando información del área…")}>
      {isError && <button type="button" onClick={() => void refetch()} className="map-feedback-action">Reintentar</button>}
    </StatusMessage>
  </div>;
  return <AreaInfoForm area={{ id: record.idArea, name: record.nombre, description: record.descripcion, imageDataUrl: record.imagen ? `/api/mapas/imagen?path=${encodeURIComponent(record.imagen)}` : null }}
    backHref={backHref} onSave={async (details) => (await saveMutation.mutateAsync(details)).imageDataUrl}
    onReload={async () => {
      const result = await refetch();
      if (result.isError || !result.data) return;
      return {
        id: result.data.idArea,
        name: result.data.nombre,
        description: result.data.descripcion,
        imageDataUrl: result.data.imagen
          ? `/api/mapas/imagen?path=${encodeURIComponent(result.data.imagen)}`
          : null,
      };
    }} />;
}

function LocalAreaInfoClient({ areaId }: { areaId: string }) {
  const snapshot = useSyncExternalStore(
    subscribeAreaStorage,
    getAreaStorageSnapshot,
    () => null
  );
  const area = useMemo(
    () =>
      parseAreaStorageSnapshot(snapshot).find((item) => item.id === areaId) ??
      null,
    [areaId, snapshot]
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

type AreaDetails = Pick<AreaRecord, "id" | "name" | "description" | "imageDataUrl">;
function AreaInfoForm({ area, backHref = "/mapa", onSave, onReload }: { area: AreaDetails; backHref?: string; onSave?: (details: Omit<AreaDetails, "id">) => Promise<string | null>; onReload?: () => Promise<AreaDetails | undefined> }) {
  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    setError: setFormError,
    clearErrors,
    formState: { errors },
  } = useForm<z.infer<typeof areaInfoFormSchema>>({
    resolver: zodResolver(areaInfoFormSchema),
    defaultValues: {
      name: area.name,
      description: area.description,
      imageDataUrl: area.imageDataUrl,
    },
    mode: "onBlur",
    shouldFocusError: true,
  });
  const name = useWatch({ control, name: "name" }) ?? "";
  const description = useWatch({ control, name: "description" }) ?? "";
  const imageDataUrl = useWatch({ control, name: "imageDataUrl" }) ?? null;
  const nameField = register("name");
  const descriptionField = register("description");
  const nameErrorId = useId();
  const descriptionErrorId = useId();
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState("");
  const [imageError, setImageError] = useState("");
  const [preparingImage, setPreparingImage] = useState(false);
  const [confirmReload, setConfirmReload] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    reset({
      name: area.name,
      description: area.description,
      imageDataUrl: area.imageDataUrl,
    });
  }, [area.id, area.name, area.description, area.imageDataUrl, reset]);

  const handleImageChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setImageError("");
    setPreparingImage(true);
    setStatus("idle");
    try {
      setValue("imageDataUrl", await prepareAreaImage(file), { shouldDirty: true });
    } catch (cause) {
      setImageError(
        cause instanceof Error
          ? cause.message
          : "No se pudo procesar la imagen."
      );
    } finally {
      setPreparingImage(false);
    }
  };

  const submit = handleSubmit(async (values) => {
    if (preparingImage) return;

    const trimmedName = values.name;
    const trimmedDescription = values.description.trim();
    clearErrors("root.server");
    setError("");
    setStatus("saving");
    if (onSave) {
      try {
        const savedImage = await onSave({ name: trimmedName, description: trimmedDescription, imageDataUrl });
        reset({
          name: trimmedName,
          description: trimmedDescription,
          imageDataUrl: savedImage,
        });
        setStatus("saved");
      } catch (cause) {
        setFormError("root.server", {
          type: "server",
          message: messageFor(cause, "area-save").text,
        });
        setStatus("idle");
      }
      return;
    }
    const result = updateAreaDetails(area.id, {
      name: trimmedName,
      description: trimmedDescription,
      imageDataUrl,
    });

    if (!result.ok) {
      setError(result.error);
      setStatus("idle");
      return;
    }

    reset({
      name: trimmedName,
      description: trimmedDescription,
      imageDataUrl,
    });
    setStatus("saved");
  });
  const feedbackError = errors.root?.server?.message ?? error;

  return (
    <div className="mx-auto max-w-5xl px-5 py-7 sm:px-8 sm:py-10">
      <Link
        href={backHref}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-forest bg-sage px-4 py-2 text-sm font-medium transition-colors hover:bg-mint motion-reduce:transition-none"
      >
        <FaArrowLeft aria-hidden="true" />
        {onSave ? "Volver al panel" : "Volver al mapa"}
      </Link>

      <div className="mt-7 grid items-start gap-7 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section aria-label="Imagen del área">
          <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-forest bg-mint/40">
            {imageDataUrl ? (
              <Image
                src={imageDataUrl}
                alt={`Imagen de ${area.name}`}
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
            <button
              type="button"
              disabled={status === "saving" || preparingImage}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-11 rounded-lg border border-forest bg-sage px-4 py-2 text-sm font-medium transition-colors hover:bg-mint motion-reduce:transition-none"
            >
              {imageDataUrl ? "Cambiar imagen" : "Añadir imagen"}
            </button>
            {imageDataUrl && (
              <button
                type="button"
                disabled={status === "saving" || preparingImage}
                onClick={() => {
                  setValue("imageDataUrl", null, { shouldDirty: true });
                  setStatus("idle");
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-forest px-4 py-2 text-sm font-medium transition-colors hover:bg-mint motion-reduce:transition-none"
              >
                <FaTrashCan aria-hidden="true" />
                Quitar imagen
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleImageChange}
              disabled={status === "saving" || preparingImage}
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

        <form
          noValidate
          onSubmit={submit}
          className="rounded-2xl border border-forest/35 bg-mint/30 p-5 sm:p-6"
        >
          <p className="font-mono text-xs uppercase tracking-widest">
            Área del recinto
          </p>
          <h1 className="mt-3 break-words text-3xl font-medium tracking-tight">
            {name.trim() || area.name}
          </h1>

          <label className="mt-6 block text-sm font-medium">
            Nombre del área
            <input
              {...nameField}
              type="text"
              value={name}
              disabled={status === "saving" || preparingImage}
              onChange={(event) => {
                nameField.onChange(event);
                clearErrors("root.server");
                setStatus("idle");
                setError("");
              }}
              maxLength={AREA_NAME_MAX_LENGTH}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? nameErrorId : undefined}
              className={`mt-2 min-h-11 w-full rounded-lg border bg-sage px-3 py-2 text-sm text-deep ${errors.name ? "border-2 border-error-border" : "border-forest"}`}
              placeholder="Ej. Recepción"
            />
          </label>
          {errors.name?.message && (
            <p id={nameErrorId} className="field-error" role="alert">
              <span aria-hidden="true">!</span>
              {errors.name.message}
            </p>
          )}

          <label className="mt-5 block text-sm font-medium">
            Descripción
            <textarea
              {...descriptionField}
              value={description}
              disabled={status === "saving"}
              onChange={(event) => {
                descriptionField.onChange(event);
                clearErrors("root.server");
                setStatus("idle");
              }}
              maxLength={AREA_DESCRIPTION_MAX_LENGTH}
              rows={7}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={errors.description ? descriptionErrorId : undefined}
              className="mt-2 w-full resize-y rounded-lg border border-forest bg-sage px-3 py-3 text-sm leading-6 text-deep"
              placeholder="Describe la información relevante de esta área del recinto."
            />
          </label>
          {errors.description?.message && (
            <p id={descriptionErrorId} className="field-error" role="alert">
              <span aria-hidden="true">!</span>
              {errors.description.message}
            </p>
          )}
          <p className="mt-2 text-right text-xs">
            {description.length}/{AREA_DESCRIPTION_MAX_LENGTH}
          </p>

          <StatusMessage
            message={feedbackError ? failure(feedbackError) : status === "saved" ? success(onSave ? "Información guardada." : "Información guardada. Guarda el mapa para confirmar.") : null}
            className="mt-4"
          >
            {feedbackError && onReload && <button type="button" onClick={() => setConfirmReload(true)} className="map-feedback-action">Recargar área</button>}
          </StatusMessage>
          {onReload && <ConfirmDialog open={confirmReload} title="¿Recargar el área?" description="Se descartarán los cambios sin guardar y se mostrará la versión guardada del área."
            confirmLabel="Recargar área" onCancel={() => setConfirmReload(false)} onConfirm={async () => {
              setConfirmReload(false);
              const refreshedArea = await onReload();
              if (!refreshedArea) return;
              reset({
                name: refreshedArea.name,
                description: refreshedArea.description,
                imageDataUrl: refreshedArea.imageDataUrl,
              });
              clearErrors();
              setError("");
              setStatus("idle");
            }} />}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={status === "saving" || preparingImage}
              className="min-h-11 rounded-lg bg-forest px-5 py-2 font-medium text-mint transition-colors hover:bg-deep disabled:opacity-60 motion-reduce:transition-none"
            >
              Guardar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

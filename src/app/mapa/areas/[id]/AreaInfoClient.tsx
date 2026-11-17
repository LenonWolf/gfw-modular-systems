"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { FaArrowLeft, FaImage, FaTrashCan } from "react-icons/fa6";
import { StatusMessage } from "@/components/ui/status-message";
import { failure, success } from "@/lib/client/user-messages";
import {
  AREA_DESCRIPTION_MAX_LENGTH,
  AREA_NAME_MAX_LENGTH,
  getAreaStorageSnapshot,
  parseAreaStorageSnapshot,
  subscribeAreaStorage,
  updateAreaDetails,
} from "../../area-storage";
import { prepareAreaImage } from "../../area-image";
import type { AreaRecord } from "../../types";

type SaveStatus = "idle" | "saving" | "saved";

export function AreaInfoClient({ areaId }: { areaId: string }) {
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

function AreaInfoForm({ area }: { area: AreaRecord }) {
  const [name, setName] = useState(area.name);
  const [description, setDescription] = useState(area.description);
  const [imageDataUrl, setImageDataUrl] = useState(area.imageDataUrl);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [nameError, setNameError] = useState("");
  const [error, setError] = useState("");
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [imageError, setImageError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setImageError("");
    setStatus("idle");
    try {
      setImageDataUrl(await prepareAreaImage(file));
    } catch (cause) {
      setImageError(
        cause instanceof Error
          ? cause.message
          : "No se pudo procesar la imagen."
      );
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameError("Escribe un nombre para el área. Por ejemplo, el nombre con el que la identifican tus visitantes.");
      setError("");
      setStatus("idle");
      nameInputRef.current?.focus();
      return;
    }

    setNameError("");
    setError("");
    setStatus("saving");
    const result = updateAreaDetails(area.id, {
      name: trimmedName,
      description: description.trim(),
      imageDataUrl,
    });

    if (!result.ok) {
      setError(result.error);
      setStatus("idle");
      return;
    }

    setName(trimmedName);
    setDescription(description.trim());
    setStatus("saved");
  };

  return (
    <div className="mx-auto max-w-5xl px-5 py-7 sm:px-8 sm:py-10">
      <Link
        href="/mapa"
        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-forest bg-sage px-4 py-2 text-sm font-medium transition-colors hover:bg-mint motion-reduce:transition-none"
      >
        <FaArrowLeft aria-hidden="true" />
        Volver al mapa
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
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-11 rounded-lg border border-forest bg-sage px-4 py-2 text-sm font-medium transition-colors hover:bg-mint motion-reduce:transition-none"
            >
              {imageDataUrl ? "Cambiar imagen" : "Añadir imagen"}
            </button>
            {imageDataUrl && (
              <button
                type="button"
                onClick={() => {
                  setImageDataUrl(null);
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
          onSubmit={handleSubmit}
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
              ref={nameInputRef}
              type="text"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setStatus("idle");
                setNameError("");
                setError("");
              }}
              required
              maxLength={AREA_NAME_MAX_LENGTH}
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? "area-info-name-error" : undefined}
              className={`mt-2 min-h-11 w-full rounded-lg border bg-sage px-3 py-2 text-sm text-deep ${nameError ? "border-2 border-error-border" : "border-forest"}`}
              placeholder="Ej. Recepción"
            />
          </label>
          {nameError && (
            <p id="area-info-name-error" className="field-error" role="alert">
              <span aria-hidden="true">!</span>
              {nameError}
            </p>
          )}

          <label className="mt-5 block text-sm font-medium">
            Descripción
            <textarea
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                setStatus("idle");
              }}
              maxLength={AREA_DESCRIPTION_MAX_LENGTH}
              rows={7}
              className="mt-2 w-full resize-y rounded-lg border border-forest bg-sage px-3 py-3 text-sm leading-6 text-deep"
              placeholder="Describe la información relevante de esta área del recinto."
            />
          </label>
          <p className="mt-2 text-right text-xs">
            {description.length}/{AREA_DESCRIPTION_MAX_LENGTH}
          </p>

          <StatusMessage
            message={error ? failure(error) : status === "saved" ? success("Información guardada. Guarda el mapa para confirmar.") : null}
            className="mt-4"
          />

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={status === "saving"}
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

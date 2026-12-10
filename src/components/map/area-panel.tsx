"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { FaArrowUpRightFromSquare, FaMapLocationDot, FaXmark } from "react-icons/fa6";
import {
  getAreaStorageSnapshot,
  parseAreaStorageSnapshot,
  subscribeAreaStorage,
} from "@/lib/mapas/area-storage";
import type { Shape } from "@/lib/mapas/types";

export default function AreaPanel({
  open,
  onClose,
  shapes,
}: {
  open: boolean;
  onClose: () => void;
  shapes: Shape[];
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const snapshot = useSyncExternalStore(
    subscribeAreaStorage,
    getAreaStorageSnapshot,
    () => null
  );
  const areaIds = useMemo(
    () => new Set(shapes.flatMap((shape) => (shape.areaId ? [shape.areaId] : []))),
    [shapes]
  );
  const areas = useMemo(
    () =>
      parseAreaStorageSnapshot(snapshot).filter((area) => areaIds.has(area.id)),
    [areaIds, snapshot]
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="area-panel-title"
      onClose={onClose}
      className="m-auto w-[min(92vw,520px)] rounded-2xl border border-forest bg-sage p-6 text-deep shadow-2xl backdrop:bg-deep/60"
    >
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest">
            Panel de áreas
          </p>
          <h2 id="area-panel-title" className="mt-2 text-2xl font-medium">
            Descripción e imágenes
          </h2>
        </div>
        {/* Excepción nativa: cerrar con solo icono */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar panel de áreas"
          className="grid size-11 place-items-center rounded-lg border border-forest text-deep transition-colors hover:bg-mint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep motion-reduce:transition-none"
        >
          <FaXmark aria-hidden="true" />
        </button>
      </header>

      <p className="mt-4 text-sm leading-6">
        Edita el nombre, la descripci��n y la imagen de cada ǭrea en su pǭgina de detalles.
        TambiǸn puedes renombrarla desde su etiqueta en el mapa.
      </p>

      {areas.length > 0 ? (
        <ul className="mt-5 grid gap-2">
          {areas.map((area) => (
            <li key={area.id}>
              <Link
                href={`/mapa/areas/${encodeURIComponent(area.id)}`}
                className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-forest bg-mint/40 px-4 py-3 text-sm font-medium transition-colors hover:bg-mint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep motion-reduce:transition-none"
              >
                <span className="min-w-0 break-words">{area.name}</span>
                <FaArrowUpRightFromSquare aria-hidden="true" className="shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-5 flex flex-col items-center gap-3 rounded-xl border border-forest/40 bg-mint/30 px-6 py-8 text-center">
          <FaMapLocationDot className="h-8 w-8" aria-hidden="true" />
          <p className="text-sm font-medium">Todavía no hay áreas con nombre.</p>
          <p className="text-xs leading-6">
            Añade un nombre a una figura con doble clic en su etiqueta o desde el
            botón de información.
          </p>
        </div>
      )}
    </dialog>
  );
}

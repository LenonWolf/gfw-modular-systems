"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { Icon } from "@/components/onboarding/visuals";

export const FLASH_TOAST_STORAGE_KEY = "gfw_flash_toast";
export const TOAST_DURATION_MS = 4500;

export type ToastPayload = {
  id?: string;
  title: string;
  description?: string;
};

export type ActiveToast = {
  id: string;
  title: string;
  description?: string;
};

let currentToast: ActiveToast | null = null;
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return currentToast;
}

function getServerSnapshot() {
  return null;
}

export function showToast(payload: ToastPayload) {
  currentToast = {
    id: payload.id ?? `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: payload.title,
    description: payload.description,
  };
  emitChange();
}

export function dismissToast() {
  if (!currentToast) return;
  currentToast = null;
  emitChange();
}

export function queueFlashToast(payload: ToastPayload) {
  const item: ActiveToast = {
    id: payload.id ?? `flash-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: payload.title,
    description: payload.description,
  };
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.setItem(FLASH_TOAST_STORAGE_KEY, JSON.stringify(item));
    }
  } catch {
    // Si sessionStorage está bloqueado, se mantiene en memoria como fallback
    currentToast = item;
    emitChange();
  }
}

export function consumeFlashToast(): ActiveToast | null {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) return null;
    const raw = window.sessionStorage.getItem(FLASH_TOAST_STORAGE_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(FLASH_TOAST_STORAGE_KEY);
    const parsed = JSON.parse(raw) as Partial<ActiveToast>;
    if (!parsed || typeof parsed.title !== "string" || !parsed.title.trim()) {
      return null;
    }
    const toast: ActiveToast = {
      id: typeof parsed.id === "string" && parsed.id ? parsed.id : `flash-${Date.now()}`,
      title: parsed.title,
      description: typeof parsed.description === "string" ? parsed.description : undefined,
    };
    currentToast = toast;
    emitChange();
    return toast;
  } catch {
    try {
      window.sessionStorage?.removeItem(FLASH_TOAST_STORAGE_KEY);
    } catch {
      // ignore
    }
    return null;
  }
}

export function ToastViewport() {
  const toast = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();

  // Al montar o al cambiar de ruta tras redirección, consume el flash de sessionStorage.
  // Al guardarse en el store de módulo (`currentToast`), el doble montaje de React Strict Mode
  // en desarrollo conserva el toast activo aunque el primer efecto haga cleanup.
  useEffect(() => {
    consumeFlashToast();
  }, [pathname]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      dismissToast();
    }, TOAST_DURATION_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [toast]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex max-w-sm flex-col items-end sm:right-6 sm:bottom-6"
    >
      {toast && (
        <motion.div
          key={toast.id}
          data-testid="toast-notification"
          initial={reducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.18 }}
          className="pointer-events-auto flex w-full items-start gap-3 rounded-2xl border border-forest bg-deep p-4 text-mint shadow-lg"
        >
          <span
            aria-hidden="true"
            className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-mint text-deep"
          >
            <Icon name="check" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-semibold text-mint">{toast.title}</p>
            {toast.description && (
              <p className="mt-1 break-words text-xs leading-5 text-mint/90">
                {toast.description}
              </p>
            )}
          </div>
          {/* Excepción nativa: cerrar con solo icono */}
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Cerrar notificación"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border border-mint/40 px-2 text-xs text-mint transition-colors hover:bg-forest focus-visible:outline-mint! motion-reduce:transition-none"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </motion.div>
      )}
    </div>
  );
}

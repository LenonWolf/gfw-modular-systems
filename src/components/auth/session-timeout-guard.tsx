"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { getSession, signIn, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { revalidarSesionSchema } from "@/lib/validation/onboarding";
import { z } from "zod";

class RevalidationFailure extends Error {
  constructor(
    message: string,
    readonly field?: "contraseniaAdmin" | "root.server",
  ) {
    super(message);
  }
}

type SessionTimeoutGuardProps = {
  correo: string;
  expiraEn: number;
  revalidableHasta: number;
  children: ReactNode;
};

export function SessionTimeoutGuard({
  correo,
  expiraEn: initialExpiraEn,
  revalidableHasta: initialRevalidableHasta,
  children,
}: SessionTimeoutGuardProps) {
  const router = useRouter();
  const [expiraEn, setExpiraEn] = useState(initialExpiraEn);
  const [revalidableHasta, setRevalidableHasta] = useState(
    initialRevalidableHasta,
  );
  const [modalOpen, setModalOpen] = useState(false);
  const form = useForm<
    z.input<typeof revalidarSesionSchema>,
    unknown,
    z.output<typeof revalidarSesionSchema>
  >({
    resolver: zodResolver(revalidarSesionSchema),
    defaultValues: { contraseniaAdmin: "" },
    mode: "onBlur",
    shouldFocusError: true,
  });
  const {
    clearErrors,
    formState,
    handleSubmit,
    register,
    reset,
    setError,
  } = form;

  const redirectingRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const forceLogout = useCallback(async () => {
    if (redirectingRef.current) return;
    redirectingRef.current = true;
    try {
      await signOut({ redirect: false });
    } catch (failure) {
      console.error("[SESSION_TIMEOUT_SIGNOUT]", {
        type: failure instanceof Error ? failure.name : "UnknownError",
      });
    } finally {
      router.replace("/iniciar-sesion");
    }
  }, [router]);

  const evaluateSessionState = useCallback(() => {
    const now = Date.now();
    if (now >= revalidableHasta) {
      void forceLogout();
      return;
    }
    if (now >= expiraEn) {
      setModalOpen(true);
    }
  }, [expiraEn, revalidableHasta, forceLogout]);

  useEffect(() => {
    const now = Date.now();
    const expireTimer = window.setTimeout(
      evaluateSessionState,
      Math.max(0, expiraEn - now),
    );
    const hardLimitTimer = window.setTimeout(
      () => void forceLogout(),
      Math.max(0, revalidableHasta - now),
    );

    return () => {
      window.clearTimeout(expireTimer);
      window.clearTimeout(hardLimitTimer);
    };
  }, [expiraEn, revalidableHasta, evaluateSessionState, forceLogout]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        evaluateSessionState();
      }
    };
    const handleFocus = () => evaluateSessionState();
    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;

      void (async () => {
        try {
          const session = await getSession();
          const now = Date.now();
          if (
            !session?.user?.idAdmin ||
            session.user.email !== correo ||
            session.invalido ||
            session.authError ||
            typeof session.expiraEn !== "number" ||
            now >= session.expiraEn ||
            typeof session.revalidableHasta !== "number" ||
            now >= session.revalidableHasta
          ) {
            await forceLogout();
            return;
          }

          setExpiraEn(session.expiraEn);
          setRevalidableHasta(session.revalidableHasta);
          setModalOpen(false);
        } catch (failure) {
          console.error("[SESSION_TIMEOUT_PAGESHOW]", {
            type: failure instanceof Error ? failure.name : "UnknownError",
          });
          await forceLogout();
        }
      })();
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [correo, evaluateSessionState, forceLogout]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (modalOpen && !dialog.open) {
      dialog.showModal();
    } else if (!modalOpen && dialog.open) {
      dialog.close();
    }
  }, [modalOpen]);

  useEffect(() => {
    if (modalOpen) {
      inputRef.current?.focus();
    }
  }, [modalOpen]);

  const revalidationMutation = useMutation({
    mutationFn: async ({
      contraseniaAdmin,
    }: z.output<typeof revalidarSesionSchema>) => {
      if (Date.now() >= revalidableHasta) {
        await forceLogout();
        throw new Error("La sesión ya no se puede revalidar.");
      }

      let result;
      try {
        result = await signIn("revalidar", {
          contraseniaAdmin,
          redirect: false,
        });
      } catch {
        if (Date.now() >= revalidableHasta) {
          await forceLogout();
          throw new Error("La sesión ya no se puede revalidar.");
        }
        throw new RevalidationFailure(
          "No se pudo validar tu sesión. Inténtalo de nuevo.",
          "root.server",
        );
      }

      if (redirectingRef.current) {
        throw new Error("La sesión se está cerrando.");
      }
      if (!result?.ok) {
        if (Date.now() >= revalidableHasta) {
          await forceLogout();
          throw new Error("La sesión ya no se puede revalidar.");
        }
        throw new RevalidationFailure(
          "Contraseña incorrecta o cuenta bloqueada temporalmente.",
          "contraseniaAdmin",
        );
      }

      if (Date.now() >= revalidableHasta) {
        await forceLogout();
        throw new Error("La sesión ya no se puede revalidar.");
      }

      const updatedSession = await getSession();
      const updatedExpiraEn = updatedSession?.expiraEn;
      const updatedRevalidableHasta = updatedSession?.revalidableHasta;
      if (
        redirectingRef.current ||
        !updatedSession?.user?.idAdmin ||
        updatedSession.user.email !== correo ||
        updatedSession.invalido ||
        updatedSession.authError ||
        typeof updatedExpiraEn !== "number" ||
        Date.now() >= updatedExpiraEn ||
        typeof updatedRevalidableHasta !== "number" ||
        Date.now() >= updatedRevalidableHasta
      ) {
        await forceLogout();
        throw new Error("La sesión ya no se puede revalidar.");
      }
      return {
        expiraEn: updatedExpiraEn,
        revalidableHasta: updatedRevalidableHasta,
      };
    },
    onSuccess: (updatedSession) => {
      setExpiraEn(updatedSession.expiraEn);
      setRevalidableHasta(updatedSession.revalidableHasta);
      reset({ contraseniaAdmin: "" });
      setModalOpen(false);
    },
    onError: (failure) => {
      if (redirectingRef.current) return;
      if (Date.now() >= revalidableHasta) {
        void forceLogout();
        return;
      }
      const field =
        failure instanceof RevalidationFailure
          ? failure.field ?? "root.server"
          : "root.server";
      setError(field, {
        type: "server",
        message:
          failure instanceof Error
            ? failure.message
            : "No se pudo validar tu sesión. Inténtalo de nuevo.",
      });
    },
  });
  const pending = revalidationMutation.isPending;
  const revalidationError =
    formState.errors.contraseniaAdmin?.message ??
    formState.errors.root?.server?.message;
  const handleRevalidate = handleSubmit(({ contraseniaAdmin }) => {
    clearErrors("root.server");
    revalidationMutation.mutate({ contraseniaAdmin });
  });
  const passwordRegistration = register("contraseniaAdmin", {
    onChange: () => clearErrors("root.server"),
  });

  return (
    <>
      <div inert={modalOpen}>{children}</div>

      <dialog
        ref={dialogRef}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(92vw,420px)] overflow-y-auto rounded-xl border border-forest bg-sage p-6 text-deep shadow-xl backdrop:bg-deep/60 backdrop:backdrop-blur-xs"
        aria-labelledby="session-timeout-title"
        aria-describedby="session-timeout-description"
        onCancel={(event) => event.preventDefault()}
        onClose={() => {
          if (modalOpen && !dialogRef.current?.open) {
            dialogRef.current?.showModal();
          }
        }}
      >
        <h2
          id="session-timeout-title"
          className="text-lg font-semibold tracking-tight"
        >
          Tu sesión ha expirado
        </h2>
        <p
          id="session-timeout-description"
          className="mt-2 text-sm leading-6 text-deep/80"
        >
          Por seguridad, las sesiones duran 30 minutos. Ingresa tu contraseña
          para continuar donde te quedaste.
        </p>

        <form
          noValidate
          onSubmit={handleRevalidate}
          className="mt-5 space-y-4"
          aria-busy={pending}
        >
          <div>
            <label
              htmlFor="revalidar-correo"
              className="block text-xs font-medium text-deep/80"
            >
              Cuenta actual
            </label>
            <input
              id="revalidar-correo"
              type="email"
              autoComplete="username"
              value={correo}
              disabled
              readOnly
              className="mt-1 w-full rounded-lg border border-forest/30 bg-mint/20 px-3 py-2 text-sm text-deep/70"
            />
          </div>

          <div>
            <label
              htmlFor="revalidar-contrasenia"
              className="block text-xs font-medium text-deep"
            >
              Contraseña
            </label>
            <input
              {...passwordRegistration}
              ref={(element) => {
                passwordRegistration.ref(element);
                inputRef.current = element;
              }}
              id="revalidar-contrasenia"
              type="password"
              autoComplete="current-password"
              disabled={pending}
              aria-invalid={revalidationError ? "true" : undefined}
              aria-describedby={
                revalidationError ? "revalidar-error" : undefined
              }
              className="mt-1 w-full rounded-lg border border-forest bg-white px-3 py-2 text-sm text-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep"
            />
          </div>

          {revalidationError ? (
            <p
              id="revalidar-error"
              role="alert"
              className="text-xs font-medium text-red-700"
            >
              {revalidationError}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={pending}
              onClick={() => void forceLogout()}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-forest/40 px-4 py-2 text-sm font-medium text-deep transition hover:bg-mint/30 disabled:opacity-60"
            >
              Cerrar sesión
            </button>
            <button
              type="submit"
              disabled={pending}
              className="inline-flex min-h-10 items-center justify-center rounded-lg bg-deep px-4 py-2 text-sm font-medium text-mint transition hover:bg-forest disabled:opacity-60"
            >
              {pending ? "Verificando..." : "Continuar sesión"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

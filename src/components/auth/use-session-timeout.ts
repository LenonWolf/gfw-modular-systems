"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { getSession, signIn, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";

export type RevalidationField = "contraseniaAdmin" | "root.server";

class RevalidationFailure extends Error {
    constructor(
        message: string,
        readonly field?: RevalidationField,
    ) {
        super(message);
    }
}

type SessionWindow = {
    expiraEn: number;
    revalidableHasta: number;
    modalOpen: boolean;
};

type ValidatedSession = {
    expiraEn: number;
    revalidableHasta: number;
};

function validarSesion(
    session: Awaited<ReturnType<typeof getSession>>,
    correo: string,
    now = Date.now(),
): ValidatedSession | null {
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
        return null;
    }
    return {
        expiraEn: session.expiraEn,
        revalidableHasta: session.revalidableHasta,
    };
}

export function useSessionTimeout({
    correo,
    initialExpiraEn,
    initialRevalidableHasta,
    onRevalidated,
    onRevalidationError,
}: {
    correo: string;
    initialExpiraEn: number;
    initialRevalidableHasta: number;
    onRevalidated: () => void;
    onRevalidationError: (field: RevalidationField, message: string) => void;
}) {
    const router = useRouter();
    const redirectingRef = useRef(false);
    const [windowState, setWindowState] = useState<SessionWindow>({
        expiraEn: initialExpiraEn,
        revalidableHasta: initialRevalidableHasta,
        modalOpen: false,
    });
    const { expiraEn, revalidableHasta, modalOpen } = windowState;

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
        setWindowState((prev) =>
            prev.modalOpen ? prev : { ...prev, modalOpen: true },
        );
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
        if (document.visibilityState === "visible") evaluateSessionState();
        };
        const handleFocus = () => evaluateSessionState();
        const handlePageShow = (event: PageTransitionEvent) => {
        if (!event.persisted) return;

        void (async () => {
            try {
            const valid = validarSesion(await getSession(), correo);
            if (!valid) {
                await forceLogout();
                return;
            }
            setWindowState({ ...valid, modalOpen: false });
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

    const revalidationMutation = useMutation({
        mutationFn: async (contraseniaAdmin: string) => {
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

        const valid = validarSesion(await getSession(), correo);
        if (redirectingRef.current || !valid) {
            await forceLogout();
            throw new Error("La sesión ya no se puede revalidar.");
        }
        return valid;
        },
        onSuccess: (updated) => {
        setWindowState({ ...updated, modalOpen: false });
        onRevalidated();
        },
        onError: (failure) => {
        if (redirectingRef.current) return;
        if (Date.now() >= revalidableHasta) {
            void forceLogout();
            return;
        }
        const field: RevalidationField =
            failure instanceof RevalidationFailure
            ? (failure.field ?? "root.server")
            : "root.server";
        onRevalidationError(
            field,
            failure instanceof Error
            ? failure.message
            : "No se pudo validar tu sesión. Inténtalo de nuevo.",
        );
        },
    });

    return {
        modalOpen,
        pending: revalidationMutation.isPending,
        forceLogout,
        revalidate: revalidationMutation.mutate,
    };
}
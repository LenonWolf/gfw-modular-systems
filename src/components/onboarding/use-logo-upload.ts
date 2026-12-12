"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { validateLogo } from "@/lib/validation/logo";

type LogoState = {
    file: File | null;
    preview: string;
    error: string;
    validating: boolean;
};

const INITIAL_LOGO: LogoState = {
    file: null,
    preview: "",
    error: "",
    validating: false,
};

export function useLogoUpload(onChange?: () => void) {
    const [state, setState] = useState<LogoState>(INITIAL_LOGO);
    const logoVersion = useRef(0);
    const pendingRef = useRef(false);
    const previewRef = useRef("");
    const fileInputRef = useRef<HTMLInputElement>(null);

    const revokePreview = useCallback(() => {
        if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current);
        previewRef.current = "";
        }
    }, []);

    useEffect(() => {
        // Async-generation counter: invalidates any in-flight validation on unmount.
        return () => {
        // eslint-disable-next-line react-hooks/exhaustive-deps
        logoVersion.current++;
        revokePreview();
        };
    }, [revokePreview]);

    const selectLogo = useCallback(
        async (file?: File) => {
        const version = ++logoVersion.current;
        revokePreview();
        onChange?.();

        if (!file) {
            pendingRef.current = false;
            setState(INITIAL_LOGO);
            return;
        }

        pendingRef.current = true;
        setState({ file: null, preview: "", error: "", validating: true });

        try {
            await validateLogo(file);
            if (version !== logoVersion.current) return;
            const url = URL.createObjectURL(file);
            previewRef.current = url;
            setState({ file, preview: url, error: "", validating: false });
        } catch (error) {
            if (version === logoVersion.current) {
            setState({
                file: null,
                preview: "",
                error:
                error instanceof Error ? error.message : "No se pudo validar el logo.",
                validating: false,
            });
            }
        } finally {
            if (version === logoVersion.current) {
            pendingRef.current = false;
            }
        }
        },
        [onChange, revokePreview],
    );

    const removeLogo = useCallback(() => {
        if (fileInputRef.current) fileInputRef.current.value = "";
        void selectLogo();
    }, [selectLogo]);

    const resetLogo = useCallback(() => {
        revokePreview();
        if (fileInputRef.current) fileInputRef.current.value = "";
        setState((current) => ({ ...current, file: null, preview: "" }));
    }, [revokePreview]);

    const failLogo = useCallback(
        (error: string) => {
        revokePreview();
        setState((current) => ({ ...current, file: null, preview: "", error }));
        },
        [revokePreview],
    );

    const setValidating = useCallback((validating: boolean) => {
        setState((current) => ({ ...current, validating }));
    }, []);

    return {
        logo: state.file,
        preview: state.preview,
        logoError: state.error,
        validatingLogo: state.validating,
        logoVersion,
        pendingRef,
        fileInputRef,
        selectLogo,
        removeLogo,
        resetLogo,
        failLogo,
        setValidating,
    };
}
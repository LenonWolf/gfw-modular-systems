import { describe, expect, it } from "vitest";
import { ROTATION_STEP } from "@/lib/mapas/geometry";
import {
    isTypingTarget,
    resolveShortcut,
    type ShortcutContext,
    type ShortcutKey,
} from "@/components/map/editor/map-shortcut-keys";

const ctx = (patch: Partial<ShortcutContext> = {}): ShortcutContext => ({
    busy: false,
    typing: false,
    dialogOpen: false,
    tool: "select",
    draftPointCount: 0,
    hasSelection: false,
    ...patch,
});

const key = (patch: Partial<ShortcutKey>): ShortcutKey => ({
    key: "",
    code: "",
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    repeat: false,
    ...patch,
});

describe("resolveShortcut", () => {
    it("deshace con Ctrl+Z, rehace con Ctrl+Shift+Z y acepta Cmd en Mac", () => {
        expect(resolveShortcut(key({ code: "KeyZ", ctrlKey: true }), ctx())).toEqual({ action: { type: "undo" }, preventDefault: true });
        expect(resolveShortcut(key({ code: "KeyZ", ctrlKey: true, shiftKey: true }), ctx())?.action).toEqual({ type: "redo" });
        expect(resolveShortcut(key({ code: "KeyZ", metaKey: true }), ctx())?.action).toEqual({ type: "undo" });
    });

    it("guarda con Ctrl+S, pero no con un diálogo abierto", () => {
        expect(resolveShortcut(key({ code: "KeyS", ctrlKey: true }), ctx())?.action).toEqual({ type: "save" });
        expect(resolveShortcut(key({ code: "KeyS", ctrlKey: true }), ctx({ dialogOpen: true }))).toBeNull();
        expect(resolveShortcut(key({ code: "KeyZ", ctrlKey: true }), ctx({ dialogOpen: true }))).toBeNull();
    });

    it("ignora todo mientras el editor está ocupado o se escribe en un campo", () => {
        expect(resolveShortcut(key({ code: "KeyZ", ctrlKey: true }), ctx({ busy: true }))).toBeNull();
        expect(resolveShortcut(key({ key: "Delete" }), ctx({ typing: true, hasSelection: true }))).toBeNull();
    });

    it("resuelve Ctrl+C, Ctrl+X y Ctrl+V antes que las herramientas de una sola tecla", () => {
        expect(resolveShortcut(key({ code: "KeyC", ctrlKey: true }), ctx())?.action).toEqual({ type: "copy", cut: false });
        expect(resolveShortcut(key({ code: "KeyX", ctrlKey: true }), ctx())?.action).toEqual({ type: "copy", cut: true });
        expect(resolveShortcut(key({ code: "KeyV", ctrlKey: true }), ctx())?.action).toEqual({ type: "paste" });
        expect(resolveShortcut(key({ code: "KeyV" }), ctx())?.action).toEqual({ type: "tool", tool: "select" });
    });

    it("elige la herramienta por tecla: P es línea y Shift+P es polígono", () => {
        expect(resolveShortcut(key({ code: "KeyP" }), ctx())?.action).toEqual({ type: "tool", tool: "line" });
        expect(resolveShortcut(key({ code: "KeyP", shiftKey: true }), ctx())?.action).toEqual({ type: "tool", tool: "polygon" });
        expect(resolveShortcut(key({ code: "KeyD" }), ctx())?.action).toEqual({ type: "tool", tool: "door" });
        expect(resolveShortcut(key({ code: "KeyU" }), ctx())?.action).toEqual({ type: "union" });
    });

    it("activa el modo mano con H sin bloquear la tecla ni repetirse", () => {
        expect(resolveShortcut(key({ code: "KeyH" }), ctx())).toEqual({ action: { type: "startPan" }, preventDefault: false });
        expect(resolveShortcut(key({ code: "KeyH", repeat: true }), ctx())).toBeNull();
    });

    it("borra solo si hay selección y sin Ctrl", () => {
        expect(resolveShortcut(key({ key: "Delete" }), ctx({ hasSelection: true }))?.action).toEqual({ type: "delete" });
        expect(resolveShortcut(key({ key: "Backspace" }), ctx({ hasSelection: true }))?.action).toEqual({ type: "delete" });
        expect(resolveShortcut(key({ key: "Delete" }), ctx())).toBeNull();
        expect(resolveShortcut(key({ key: "Delete", ctrlKey: true }), ctx({ hasSelection: true }))).toBeNull();
    });

    it("cierra el polígono con Enter solo con tres puntos o más", () => {
        expect(resolveShortcut(key({ key: "Enter" }), ctx({ tool: "polygon", draftPointCount: 6 })))
            .toEqual({ action: { type: "finishPolygon" }, preventDefault: false });
        expect(resolveShortcut(key({ key: "Enter" }), ctx({ tool: "polygon", draftPointCount: 4 }))).toBeNull();
    });

    it("rota con corchetes y escala con Shift + y Shift - sobre la selección", () => {
        expect(resolveShortcut(key({ key: "]" }), ctx({ hasSelection: true }))?.action).toEqual({ type: "rotate", delta: ROTATION_STEP });
        expect(resolveShortcut(key({ key: "[" }), ctx({ hasSelection: true }))?.action).toEqual({ type: "rotate", delta: -ROTATION_STEP });
        expect(resolveShortcut(key({ key: "[" }), ctx())).toBeNull();
        expect(resolveShortcut(key({ key: "+", shiftKey: true }), ctx())?.action).toEqual({ type: "scale", factor: 1.1 });
        expect(resolveShortcut(key({ key: "_", shiftKey: true }), ctx())?.action).toEqual({ type: "scale", factor: 0.9 });
    });

    it("alterna el snapping con S y Shift+S, exporta y abre el panel de áreas", () => {
        expect(resolveShortcut(key({ key: "s", code: "KeyS" }), ctx())?.action).toEqual({ type: "toggleSnap" });
        expect(resolveShortcut(key({ key: "S", code: "KeyS", shiftKey: true }), ctx())?.action).toEqual({ type: "toggleSnap" });
        expect(resolveShortcut(key({ code: "KeyE", ctrlKey: true, shiftKey: true }), ctx())?.action).toEqual({ type: "export" });
        expect(resolveShortcut(key({ code: "KeyA", ctrlKey: true, shiftKey: true }), ctx())?.action).toEqual({ type: "openAreaPanel" });
    });

    it("Escape limpia la interacción sin bloquear la tecla", () => {
        expect(resolveShortcut(key({ key: "Escape" }), ctx())).toEqual({ action: { type: "escape" }, preventDefault: false });
    });
});

describe("isTypingTarget", () => {
    it("reconoce campos de texto, selects y contenido editable", () => {
        expect(isTypingTarget({ tagName: "INPUT" } as unknown as EventTarget)).toBe(true);
        expect(isTypingTarget({ tagName: "TEXTAREA" } as unknown as EventTarget)).toBe(true);
        expect(isTypingTarget({ tagName: "SELECT" } as unknown as EventTarget)).toBe(true);
        expect(isTypingTarget({ tagName: "DIV", isContentEditable: true } as unknown as EventTarget)).toBe(true);
        expect(isTypingTarget({ tagName: "DIV", isContentEditable: false } as unknown as EventTarget)).toBe(false);
        expect(isTypingTarget(null)).toBe(false);
    });
});

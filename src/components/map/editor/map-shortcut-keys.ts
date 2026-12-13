import { ROTATION_STEP } from "@/lib/mapas/geometry";
import type { Tool } from "@/lib/mapas/types";

// Decide qué hace cada tecla del editor. Es una función pura: no toca el DOM ni el estado,
// así que se puede probar sin montar el lienzo. El orden de las reglas importa
// (por ejemplo, Ctrl+V debe resolverse antes que V sola).

export type ShortcutKey = Pick<
    KeyboardEvent,
    "key" | "code" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey" | "repeat"
>;

export type ShortcutContext = {
    // el editor está guardando, abriendo o cargando
    busy: boolean;
    // el foco está en un campo de texto: las teclas son del campo, no del editor
    typing: boolean;
    // diálogo de área, panel de áreas o editor de etiqueta abiertos
    dialogOpen: boolean;
    tool: Tool;
    draftPointCount: number;
    hasSelection: boolean;
};

export type ShortcutAction =
    | { type: "undo" }
    | { type: "redo" }
    | { type: "save" }
    | { type: "export" }
    | { type: "openAreaPanel" }
    | { type: "startPan" }
    | { type: "copy"; cut: boolean }
    | { type: "paste" }
    | { type: "scale"; factor: number }
    | { type: "tool"; tool: Tool }
    | { type: "union" }
    | { type: "escape" }
    | { type: "delete" }
    | { type: "finishPolygon" }
    | { type: "rotate"; delta: number }
    | { type: "toggleSnap" };

export type ShortcutResult = { action: ShortcutAction; preventDefault: boolean };

const TOOL_BY_CODE: Record<string, Tool> = {
    KeyV: "select",
    KeyP: "line",
    KeyR: "square",
    KeyT: "triangle",
    KeyN: "add-node",
    KeyD: "door",
};

export function isTypingTarget(target: EventTarget | null) {
    const element = target as HTMLElement | null;
    return Boolean(
        element &&
        (element.tagName === "INPUT" ||
            element.tagName === "TEXTAREA" ||
            element.tagName === "SELECT" ||
            element.isContentEditable),
    );
}

const run = (action: ShortcutAction, preventDefault = true): ShortcutResult => ({
    action,
    preventDefault,
});

export function resolveShortcut(event: ShortcutKey, ctx: ShortcutContext): ShortcutResult | null {
    if (ctx.busy || ctx.typing) return null;
    const mod = event.ctrlKey || event.metaKey;
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;

    // deshacer, rehacer y guardar no actúan con un diálogo abierto
    if (mod && event.code === "KeyZ") {
        if (ctx.dialogOpen) return null;
        return run({ type: event.shiftKey ? "redo" : "undo" });
    }
    if (mod && !event.shiftKey && event.code === "KeyS") {
        if (ctx.dialogOpen) return null;
        return run({ type: "save" });
    }
    if (mod && event.shiftKey && event.code === "KeyE") return run({ type: "export" });
    if (mod && event.shiftKey && event.code === "KeyA") return run({ type: "openAreaPanel" });

    // mantener H activa el modo mano; la repetición del teclado no vuelve a activarlo
    if (event.code === "KeyH" && plain) {
        return event.repeat ? null : run({ type: "startPan" }, false);
    }

    if (mod && !event.shiftKey && event.code === "KeyC") return run({ type: "copy", cut: false });
    if (mod && !event.shiftKey && event.code === "KeyX") return run({ type: "copy", cut: true });
    if (mod && !event.shiftKey && event.code === "KeyV") return run({ type: "paste" });

    if (event.shiftKey && (event.key === "+" || event.key === "=" || event.code === "NumpadAdd")) {
        return run({ type: "scale", factor: 1.1 });
    }
    if (
        event.shiftKey &&
        (event.key === "-" || event.key === "_" || event.code === "NumpadSubtract")
    ) {
        return run({ type: "scale", factor: 0.9 });
    }

    if (event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey && event.code === "KeyP") {
        return run({ type: "tool", tool: "polygon" });
    }

    if (plain) {
        const tool = TOOL_BY_CODE[event.code];
        if (tool) return run({ type: "tool", tool });
        if (event.code === "KeyU") return run({ type: "union" });
    }

    if (event.key === "Escape") return run({ type: "escape" }, false);

    if (
        (event.key === "Delete" || event.key === "Backspace") &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        ctx.hasSelection
    ) {
        return run({ type: "delete" });
    }

    if (event.key === "Enter" && ctx.tool === "polygon" && ctx.draftPointCount >= 6) {
        return run({ type: "finishPolygon" }, false);
    }

    if (ctx.hasSelection && (event.key === "[" || event.key === "]")) {
        return run({ type: "rotate", delta: event.key === "]" ? ROTATION_STEP : -ROTATION_STEP });
    }

    if ((event.key === "s" || event.key === "S") && !event.ctrlKey && !event.metaKey && !event.altKey) {
        return run({ type: "toggleSnap" });
    }

    return null;
}

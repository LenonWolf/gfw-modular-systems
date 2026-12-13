// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useHtmlImage } from "@/components/map/editor/use-html-image";

// jsdom no descarga imágenes: cada instancia se guarda para disparar su carga a mano
class FakeImage {
    static created: FakeImage[] = [];
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    src = "";
    constructor() {
        FakeImage.created.push(this);
    }
}

beforeEach(() => {
    FakeImage.created = [];
    vi.stubGlobal("Image", FakeImage);
});
afterEach(() => vi.unstubAllGlobals());

it("devuelve la imagen cuando termina de cargar", () => {
    const { result } = renderHook(() => useHtmlImage("/fondo.webp"));
    expect(result.current).toBeNull();
    const [image] = FakeImage.created;
    expect(image.src).toBe("/fondo.webp");
    act(() => image.onload?.());
    expect(result.current).toBe(image);
});

it("devuelve null si la imagen falla", () => {
    const { result } = renderHook(() => useHtmlImage("/roto.webp"));
    act(() => FakeImage.created[0].onerror?.());
    expect(result.current).toBeNull();
});

it("descarta una carga vieja que termina después de cambiar de src", () => {
    const { result, rerender } = renderHook(({ src }) => useHtmlImage(src), {
        initialProps: { src: "/primero.webp" as string | null },
    });
    const [first] = FakeImage.created;
    rerender({ src: "/segundo.webp" });
    const second = FakeImage.created[1];

    act(() => first.onload?.());
    expect(result.current).toBeNull();

    act(() => second.onload?.());
    expect(result.current).toBe(second);
});

it("no crea ninguna imagen sin src", () => {
    const { result } = renderHook(() => useHtmlImage(null));
    expect(FakeImage.created).toHaveLength(0);
    expect(result.current).toBeNull();
});

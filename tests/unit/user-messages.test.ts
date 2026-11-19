import { describe, expect, it } from "vitest";
import { messageFor, type MessageContext } from "@/lib/client/user-messages";

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}
const api = (status: number, message = "Mensaje interno del servidor") => new ApiError(status, message);
const technical = /Datos inválidos|Formato no permitido|Solicitud demasiado grande|Mensaje interno|HTTP|\b[45]\d\d\b|Error:/;

describe("messageFor", () => {
  it.each([400, 401, 403, 404, 409, 413, 415, 429, 500, 502, 503, 504, 418])("no expone el mensaje original ni el código %i", (status) => {
    const contexts: MessageContext[] = ["map-save", "map-load", "map-list", "map-image", "area-image", "area-load", "area-save", "logo", "session"];
    for (const context of contexts) {
      const message = messageFor(api(status, "Datos inválidos"), context);
      expect(message.tone).toBe("error");
      expect(message.text).not.toMatch(technical);
      expect(message.text.length).toBeGreaterThan(20);
    }
  });

  it("traduce el formato de imagen no permitido", () => {
    expect(messageFor(api(415, "Formato no permitido"), "map-image").text).toBe("Ese formato de imagen no es compatible. Usa PNG, JPG o WebP.");
  });

  it("indica el límite cuando el contenido es demasiado grande", () => {
    expect(messageFor(api(413), "map-image").text).toMatch(/2 MiB/);
    expect(messageFor(api(413), "map-save").text).toMatch(/2 MiB/);
  });

  it("ofrece iniciar sesión ante 401 y conserva el borrador en el editor", () => {
    const message = messageFor(api(401), "map-save");
    expect(message.action).toBe("login");
    expect(message.text).toMatch(/Tu sesión expiró.*borrador/);
  });

  it("ofrece reintentar ante fallos del servicio y estados desconocidos", () => {
    expect(messageFor(api(503), "map-save")).toMatchObject({ action: "retry", text: expect.stringMatching(/no está disponible/) });
    expect(messageFor(api(418), "map-load").action).toBe("retry");
  });

  it("explica el conflicto de versión al guardar", () => {
    expect(messageFor(api(409), "map-save").text).toMatch(/El mapa cambió/);
  });

  it("explica los conflictos y ausencias del área guardada", () => {
    expect(messageFor(api(409), "area-save").text).toMatch(/El área cambió.*Recárgala/);
    expect(messageFor(api(404), "area-load").text).toMatch(/Esta área ya no existe/);
    expect(messageFor(api(400, "Datos inválidos"), "area-save").text).toMatch(/^No se pudo guardar el área\./);
  });

  it("traduce la falta de conexión", () => {
    const message = messageFor(new TypeError("Failed to fetch"), "map-list");
    expect(message.text).toMatch(/No hay conexión con el servidor/);
    expect(message.text).not.toMatch(/Failed to fetch/);
    expect(message.action).toBe("retry");
  });

  it("respeta los mensajes redactados por el frontend", () => {
    expect(messageFor(new Error("La imagen debe pesar hasta 2 MiB."), "map-image").text).toBe("La imagen debe pesar hasta 2 MiB.");
  });

  it("usa un mensaje genérico para valores que no son errores", () => {
    expect(messageFor("algo raro", "session")).toMatchObject({ tone: "error", action: "retry", text: expect.stringMatching(/^No se pudo verificar tu sesión/) });
  });
});

// Traduce errores técnicos a mensajes para el usuario: causa en lenguaje claro y siguiente paso.
// Nunca se muestra el texto original de una respuesta de la API.

export type MessageTone = "error" | "success" | "progress";
export type MessageAction = "retry" | "login";
export type UserMessage = { tone: MessageTone; text: string; action?: MessageAction };
export type MessageContext = "map-save" | "map-load" | "map-list" | "map-image" | "map-delete" | "area-image" | "area-load" | "area-save" | "logo" | "session";

const prefixes: Record<MessageContext, string> = {
  "map-save": "No se pudo guardar el mapa.",
  "map-load": "No se pudo abrir el mapa.",
  "map-list": "No se pudo cargar la lista de mapas guardados.",
  "map-delete": "No se pudo eliminar el mapa.",
  "map-image": "No se pudo subir la imagen de fondo.",
  "area-image": "No se pudo preparar la imagen del área.",
  "area-load": "No se pudo cargar la información del área.",
  "area-save": "No se pudo guardar el área.",
  logo: "No se pudo subir el logo.",
  session: "No se pudo verificar tu sesión.",
};

const imageContexts: MessageContext[] = ["map-image", "area-image", "logo"];
const mapContexts: MessageContext[] = ["map-save", "map-load", "map-list", "map-image", "map-delete", "area-load", "area-save"];

export const progress = (text: string): UserMessage => ({ tone: "progress", text });
export const success = (text: string): UserMessage => ({ tone: "success", text });
export const failure = (text: string, action?: MessageAction): UserMessage => ({ tone: "error", text, action });

function statusOf(error: unknown): number | null {
  if (!(error instanceof Error) || error.name !== "ApiError") return null;
  const status = (error as Error & { status?: unknown }).status;
  return typeof status === "number" ? status : null;
}

function fromStatus(status: number, context: MessageContext): UserMessage {
  const prefix = prefixes[context];
  const isImage = imageContexts.includes(context);
  switch (status) {
    case 401:
      return failure(
        mapContexts.includes(context)
          ? "Tu sesión expiró. Inicia sesión de nuevo para continuar; tu borrador se conserva en esta pestaña."
          : "Tu sesión expiró. Inicia sesión de nuevo para continuar.",
        "login",
      );
    case 403:
      return failure(`${prefix} Tu cuenta no tiene permiso para esta acción.`);
    case 404:
      if (context === "area-load" || context === "area-save")
        return failure("Esta área ya no existe o fue eliminada del mapa. Vuelve al panel y elige otra.");
      if (context === "map-delete")
        return failure("Ese mapa ya no existe o ya fue eliminado. Actualiza la lista de mapas guardados.");
      return context === "map-load"
        ? failure("Ese mapa ya no existe o fue eliminado. Elige otro de la lista de mapas guardados.")
        : failure(`${prefix} No encontramos el recurso solicitado. Recarga la página e inténtalo de nuevo.`);
    case 409:
      if (context === "area-save")
        return failure("El área cambió desde que la abriste. Recárgala antes de guardar para no sobrescribir otros cambios.");
      return context === "map-save"
        ? failure("El mapa cambió desde que lo abriste. Vuelve a cargarlo antes de guardar para no sobrescribir otros cambios.")
        : failure(`${prefix} Otro cambio se guardó al mismo tiempo. Recarga e inténtalo de nuevo.`);
    case 413:
      return isImage
        ? failure(`${prefix} La imagen supera el tamaño permitido de 2 MiB. Usa una imagen más ligera.`)
        : failure(`${prefix} El contenido supera el tamaño permitido de 2 MiB. Reduce las figuras o quita la imagen de fondo e inténtalo de nuevo.`);
    case 415:
      return failure(isImage
        ? "Ese formato de imagen no es compatible. Usa PNG, JPG o WebP."
        : `${prefix} El formato del archivo no es compatible.`);
    case 400:
      return failure(isImage
        ? `${prefix} No pudimos leer el archivo. Prueba con otra imagen PNG, JPG o WebP.`
        : context === "area-save"
          ? `${prefix} Hay datos que no son válidos. Revisa el nombre y la descripción e inténtalo de nuevo.`
          : `${prefix} Hay datos que no son válidos. Revisa el nombre y las figuras e inténtalo de nuevo.`);
    case 429:
      return failure(`${prefix} Hiciste demasiados intentos seguidos. Espera unos minutos e inténtalo de nuevo.`);
    default:
      return status >= 500
        ? failure(`${prefix} El servicio no está disponible en este momento. Inténtalo de nuevo en unos minutos.`, "retry")
        : failure(`${prefix} Inténtalo de nuevo.`, "retry");
  }
}

export function messageFor(error: unknown, context: MessageContext): UserMessage {
  const status = statusOf(error);
  if (status !== null) return fromStatus(status, context);
  // fetch rechaza con TypeError cuando no hay conexión con el servidor
  if (error instanceof TypeError) {
    return failure(`${prefixes[context]} No hay conexión con el servidor. Revisa tu conexión a internet e inténtalo de nuevo.`, "retry");
  }
  // los Error creados en el propio frontend ya están redactados para el usuario
  if (error instanceof Error && error.message) return failure(error.message);
  return failure(`${prefixes[context]} Inténtalo de nuevo.`, "retry");
}

export class RecoveryFailure extends Error {
  constructor(
    message: string,
    public options: { reiniciar?: boolean; agotado?: boolean; motivo?: string } = {},
  ) {
    super(message);
  }
}

const SIN_SERVICIO = "El servicio no está disponible. Inténtalo más tarde.";

async function post(accion: string, cuerpo: unknown, signal?: AbortSignal) {
  const response = await fetch(`/api/auth/recuperacion/${accion}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
    credentials: "same-origin",
    signal,
  });
  const data: unknown = await response.json().catch(() => null);
  return { response, data: (data ?? {}) as Record<string, unknown> };
}

// sin correo reenvia el codigo del flujo actual (el servidor lo toma de su cookie)
export async function solicitarCodigo(correo?: string, signal?: AbortSignal): Promise<void> {
  const { response } = await post("solicitar", correo ? { correoAdmin: correo } : {}, signal);
  if (response.status === 202) return;
  if (response.status === 400) throw new RecoveryFailure("Revisa tu correo e inténtalo de nuevo.");
  throw new RecoveryFailure(SIN_SERVICIO);
}

export async function enviarCodigo(codigo: string, signal?: AbortSignal): Promise<void> {
  const { response, data } = await post("verificar", { codigo }, signal);
  if (response.status === 200 && data.ok === true) return;
  if (response.status === 429) {
    throw new RecoveryFailure("Hiciste demasiados intentos seguidos. Espera unos minutos e inténtalo de nuevo.");
  }
  if (response.status === 400 && typeof data.error === "string") {
    // el texto se redacta aquí: no se muestra el mensaje original de la API
    const reiniciar = data.reiniciar === true, agotado = data.agotado === true;
    const mensaje = agotado
      ? "Se agotaron los intentos. Solicita un código nuevo."
      : reiniciar
        ? "Tu solicitud venció. Solicita un código nuevo."
        : "Código incorrecto o vencido. Revisa el código que te enviamos por correo o solicita uno nuevo.";
    throw new RecoveryFailure(mensaje, { reiniciar, agotado });
  }
  throw new RecoveryFailure(SIN_SERVICIO);
}

export async function restablecer(
  contrasenia: string,
  confirmarContrasenia: string,
  signal?: AbortSignal,
): Promise<void> {
  const { response, data } = await post("restablecer", { contrasenia, confirmarContrasenia }, signal);
  if (response.status === 200 && data.ok === true) return;
  if (response.status === 400 && data.reiniciar === true) {
    throw new RecoveryFailure("Tu solicitud venció. Reinicia la recuperación.", { reiniciar: true });
  }
  if (response.status === 400 && data.motivo === "igual") {
    throw new RecoveryFailure("Elige una contraseña diferente de la actual.", { motivo: "igual" });
  }
  if (response.status === 400 && data.motivo === "datos") {
    throw new RecoveryFailure("Elige una contraseña diferente de tu nombre y correo.", { motivo: "datos" });
  }
  if (response.status === 400) throw new RecoveryFailure("Revisa la contraseña e inténtalo de nuevo.");
  throw new RecoveryFailure(SIN_SERVICIO);
}

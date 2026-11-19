import { registrationPayload, type Registration, type Errors } from "@/lib/contracts/onboarding";

export class RegistrationFailure extends Error {
  constructor(message: string, public fields: Errors = {}) { super(message); }
}
const fieldNames = ["razonSocial", "correoEmp", "rfc", "giro", "estadoEmp", "municipioEmp", "nombreAdmin", "correoAdmin", "contrasenia", "logo"];
export async function registerAccount(values: Registration, logo: File | null, signal: AbortSignal): Promise<void> {
  const payload = registrationPayload(values);
  let body: FormData | string = JSON.stringify(payload);
  const headers: HeadersInit = {};
  if (logo) { body = new FormData(); body.set("datos", JSON.stringify(payload)); body.set("logo", logo); }
  else headers["Content-Type"] = "application/json";
  const response = await fetch("/api/auth/registro", { method: "POST", body, headers, signal, credentials: "same-origin" });
  const data = await response.json().catch(() => null);
  if (response.status === 201 && data?.ok === true) return;
  if (response.status === 400 && Array.isArray(data?.campos)) {
    const fields: Errors = {};
    for (const key of data.campos) if (typeof key === "string" && fieldNames.includes(key)) {
      fields[key === "contrasenia" ? "contraseniaAdmin" : key] = key === "logo" ? "Revisa el formato y tamaño del logo." : "Revisa este dato y vuelve a intentarlo.";
    }
    throw new RegistrationFailure("Revisa los datos indicados.", fields);
  }
  const messages: Record<number, string> = {
    400: "Revisa los datos e inténtalo de nuevo.", 403: "No pudimos enviar el registro. Recarga la página e inténtalo de nuevo.",
    409: "No se pudo completar el registro con estos datos. Si ya tienes una cuenta, inicia sesión o recupera tu contraseña.", 413: "El logo o los datos superan el tamaño permitido. El logo admite hasta 2 MiB; usa una imagen más ligera.",
    415: "El formato del logo no es compatible. Usa una imagen PNG, JPEG o WebP.",
  };
  throw new RegistrationFailure(messages[response.status] ?? "El servicio no está disponible. Inténtalo más tarde.");
}

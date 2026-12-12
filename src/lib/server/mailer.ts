import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

export interface Correo {
  para: string;
  desde?: string;
  asunto: string;
  texto: string;
  html?: string;
}

// sin SMTP configurado (o con MAIL_TRANSPORT=console) el correo solo se muestra en la consola del servidor
function usaConsola(): boolean {
  if (process.env.NODE_ENV === "test" || process.env.MAIL_TRANSPORT === "console") return true;
  return process.env.NODE_ENV !== "production" && !process.env.SMTP_HOST;
}

let transporte: Transporter | null = null;

function crearTransporte(): Transporter {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env;
  const puerto = Number(SMTP_PORT);
  if (!SMTP_HOST || !Number.isInteger(puerto) || !SMTP_USER || !SMTP_PASS || !MAIL_FROM) {
    // falla explicita: en produccion no se debe aceptar enviar correos sin configuracion
    throw new Error("Configuración SMTP incompleta");
  }
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: puerto,
    secure: puerto === 465,
    requireTLS: puerto !== 465, // nunca enviar credenciales ni codigos en claro
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    tls: { minVersion: "TLSv1.2" },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

// valida la configuracion al arrancar en produccion para no descubrirlo en el primer envio
export function validarConfiguracionCorreo(): void {
  if (!usaConsola()) transporte ??= crearTransporte();
}

export async function enviarCorreo(correo: Correo): Promise<void> {
  if (usaConsola()) {
    console.info("[CORREO:consola]", {
      desde: correo.desde,
      asunto: correo.asunto,
      texto: correo.texto,
    });
    return;
  }
  transporte ??= crearTransporte();
  try {
    await transporte.sendMail({
      from: correo.desde ?? process.env.MAIL_FROM,
      to: correo.para,
      subject: correo.asunto,
      text: correo.texto,
      html: correo.html,
    });
  } catch (error) {
    // el error del servidor SMTP puede traer el destinatario, solo se registra el tipo
    console.error("[CORREO_ERROR]", { type: error instanceof Error ? error.name : "UnknownError" });
    throw new Error("No se pudo enviar el correo");
  }
}

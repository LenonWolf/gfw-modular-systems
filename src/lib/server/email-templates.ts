import { SOPORTE_CORREO } from "@/lib/site-info";

export function escapeHtml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderCajaCodigo(codigo: string): string {
  return `<div style="margin:24px 0;padding:18px 12px;border:1px solid #dce5df;border-radius:8px;background-color:#f3f6f4;color:#1f3a2e;font-family:Consolas,'Courier New',monospace;font-size:30px;font-weight:700;letter-spacing:8px;text-align:center;">${escapeHtml(codigo)}</div>`;
}

export function renderBotonPrincipal({
  texto,
  url,
}: {
  texto: string;
  url: string;
}): string {
  const textoSeguro = escapeHtml(texto);
  const urlSegura = escapeHtml(url);

  return (
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:24px auto;">` +
    `<tr><td align="center" bgcolor="#315c48" style="border-radius:8px;background-color:#315c48;">` +
    `<a href="${urlSegura}" style="display:inline-block;padding:13px 22px;border:1px solid #315c48;border-radius:8px;color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;text-decoration:none;" target="_blank">${textoSeguro}</a>` +
    `</td></tr></table>` +
    `<p style="margin:0 0 16px;color:#52645a;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;text-align:center;">` +
    `Si el botón no funciona, copia y pega este enlace:<br><span style="color:#315c48;word-break:break-all;">${urlSegura}</span></p>`
  );
}

export function renderCorreoHtml({
  titulo,
  contenidoHtml,
  notaPie,
}: {
  titulo: string;
  contenidoHtml: string;
  notaPie: string;
}): string {
  const soporteSeguro = escapeHtml(SOPORTE_CORREO);

  return (
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>${escapeHtml(titulo)}</title></head>` +
    `<body style="margin:0;padding:0;background-color:#f3f6f4;color:#26382f;font-family:Arial,Helvetica,sans-serif;">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f3f6f4" style="width:100%;background-color:#f3f6f4;">` +
    `<tr><td align="center" style="padding:32px 16px;">` +
    `<table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:560px;border:1px solid #dce5df;border-radius:12px;background-color:#ffffff;overflow:hidden;">` +
    `<tr><td bgcolor="#1f3a2e" style="padding:22px 28px;background-color:#1f3a2e;color:#ffffff;">` +
    `<p style="margin:0;color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:20px;font-weight:700;letter-spacing:.3px;">SCRE <span style="color:#b9d1c2;font-weight:400;">by GFW</span></p>` +
    `</td></tr>` +
    `<tr><td style="padding:28px 28px 20px;">` +
    `<h1 style="margin:0 0 20px;color:#1f3a2e;font-family:Arial,Helvetica,sans-serif;font-size:22px;font-weight:700;line-height:1.35;">${escapeHtml(titulo)}</h1>` +
    `<div style="color:#26382f;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.65;">${contenidoHtml}</div>` +
    `</td></tr>` +
    `<tr><td bgcolor="#f8faf8" style="padding:18px 28px;border-top:1px solid #e5ebe7;background-color:#f8faf8;">` +
    `<p style="margin:0 0 10px;color:#52645a;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;">${escapeHtml(notaPie)}</p>` +
    `<p style="margin:0 0 8px;color:#52645a;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;">Soporte: <a href="mailto:${soporteSeguro}" style="color:#315c48;text-decoration:underline;">${soporteSeguro}</a></p>` +
    `<p style="margin:0;color:#7a8980;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.5;">Este es un mensaje automático; por favor, no respondas a este correo.</p>` +
    `</td></tr></table></td></tr></table></body></html>`
  );
}

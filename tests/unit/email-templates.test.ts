import { describe, expect, it } from "vitest";
import {
  escapeHtml,
  renderBotonPrincipal,
  renderCajaCodigo,
  renderCorreoHtml,
} from "@/lib/server/email-templates";
import { SOPORTE_CORREO } from "@/lib/site-info";

describe("plantillas de correo transaccional", () => {
  it("escapa caracteres HTML que podrían formar marcado o atributos", () => {
    expect(escapeHtml(`<script>alert("x") & 'y'</script>`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;) &amp; &#39;y&#39;&lt;/script&gt;",
    );
  });

  it("renderiza el layout institucional con tarjeta, encabezado y pie de soporte", () => {
    const html = renderCorreoHtml({
      titulo: "Código de verificación",
      contenidoHtml: "<p>Contenido seguro</p>",
      notaPie: "Si no solicitaste este mensaje, ignóralo.",
    });

    expect(html).toContain('<html lang="es">');
    expect(html).toContain("max-width:560px");
    expect(html).toContain("#f3f6f4");
    expect(html).toContain("#1f3a2e");
    expect(html).toContain("#315c48");
    expect(html).toContain("SCRE <span");
    expect(html).toContain("Contenido seguro");
    expect(html).toContain(`mailto:${SOPORTE_CORREO}`);
    expect(html).toContain(SOPORTE_CORREO);
    expect(html).toContain("mensaje automático");
  });

  it("escapa datos del layout, el código, el texto del botón y su URL de respaldo", () => {
    const hostile = `<img src=x onerror="alert(1)"> &`;
    const layout = renderCorreoHtml({
      titulo: hostile,
      contenidoHtml: `<p>${escapeHtml(hostile)}</p>`,
      notaPie: hostile,
    });
    expect(layout).not.toContain(hostile);
    expect(layout).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp;");

    const code = renderCajaCodigo(hostile);
    expect(code).toContain("font-family:Consolas");
    expect(code).not.toContain(hostile);

    const button = renderBotonPrincipal({
      texto: hostile,
      url: "https://example.test/activar?token=a&next=<script>",
    });
    expect(button).toContain('href="https://example.test/activar?token=a&amp;next=&lt;script&gt;"');
    expect(button).toContain("copia y pega este enlace");
    expect(button).toContain("color:#ffffff");
    expect(button).not.toContain(hostile);
  });
});

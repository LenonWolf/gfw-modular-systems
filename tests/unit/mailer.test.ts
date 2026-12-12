import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
}));

vi.mock("nodemailer", () => ({
  default: { createTransport: mocks.createTransport },
}));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  mocks.createTransport.mockReturnValue({ sendMail: mocks.sendMail });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

function configureSmtp() {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("MAIL_TRANSPORT", "");
  vi.stubEnv("SMTP_HOST", "smtp.example.test");
  vi.stubEnv("SMTP_PORT", "465");
  vi.stubEnv("SMTP_USER", "smtp-user");
  vi.stubEnv("SMTP_PASS", "smtp-password");
  vi.stubEnv("MAIL_FROM", "SCRE by GFW <default@example.test>");
}

describe("enviarCorreo", () => {
  it("usa desde como remitente cuando se especifica", async () => {
    configureSmtp();
    const { enviarCorreo } = await import("@/lib/server/mailer");
    const sender = "SCRE by GFW <support+invite@example.test>";

    await enviarCorreo({
      para: "recipient@example.test",
      desde: sender,
      asunto: "Invitación",
      texto: "Activa tu cuenta.",
    });

    expect(mocks.sendMail).toHaveBeenCalledWith({
      from: sender,
      to: "recipient@example.test",
      subject: "Invitación",
      text: "Activa tu cuenta.",
      html: undefined,
    });
  });

  it("conserva MAIL_FROM como remitente predeterminado", async () => {
    configureSmtp();
    const { enviarCorreo } = await import("@/lib/server/mailer");

    await enviarCorreo({
      para: "recipient@example.test",
      asunto: "Aviso",
      texto: "Mensaje.",
    });

    expect(mocks.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "SCRE by GFW <default@example.test>",
      }),
    );
  });

  it("registra desde en modo consola sin incluir el destinatario", async () => {
    vi.stubEnv("NODE_ENV", "test");
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const { enviarCorreo } = await import("@/lib/server/mailer");
    const recipient = "private-recipient@example.test";
    const sender = "SCRE by GFW <support+invite@example.test>";

    await enviarCorreo({
      para: recipient,
      desde: sender,
      asunto: "Invitación",
      texto: "Activa tu cuenta.",
    });

    expect(info).toHaveBeenCalledWith(
      "[CORREO:consola]",
      expect.objectContaining({ desde: sender }),
    );
    expect(JSON.stringify(info.mock.calls)).not.toContain(recipient);
  });
});

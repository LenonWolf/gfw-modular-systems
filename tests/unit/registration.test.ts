import { beforeEach, describe, expect, it, vi } from "vitest";
import { readRegistration } from "@/lib/server/registration-request";
import { registerAccount, RegistrationFailure } from "@/lib/client/registration";
import { registrationPayload } from "@/lib/contracts/onboarding";
import { registroSchema } from "@/lib/validation/onboarding";

const values = { razonSocial: "Empresa QA", correoEmp: "QA@EXAMPLE.COM", rfc: "ABC200101AB1", giro: "Consultoría", estadoEmp: "16", municipioEmp: "16053", nombreAdmin: "María Ejemplo", correoAdmin: "ADMIN@EXAMPLE.COM", contraseniaAdmin: "Una frase de prueba 2026!", confirmarContrasenia: "Una frase de prueba 2026!" };
const req = (body: BodyInit, type = "application/json", origin = "http://localhost:3000") => new Request("http://localhost:3000/api/auth/registro", { method: "POST", headers: { origin, "Content-Type": type }, body });
beforeEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe("registration contract", () => {
  it("selects exact API fields and normalizes both clients consistently", () => {
    const payload = registrationPayload(values);
    expect(payload).toEqual({ razonSocial: values.razonSocial, correoEmp: "qa@example.com", rfc: values.rfc, giro: values.giro, estadoEmp: "16", municipioEmp: "16053", nombreAdmin: values.nombreAdmin, correoAdmin: "admin@example.com", contrasenia: values.contraseniaAdmin });
    expect(registroSchema.parse(payload)).toEqual(payload);
    expect(registroSchema.safeParse({ ...payload, rolAdmin: "SUPERADMIN" }).success).toBe(false);
    expect(registroSchema.safeParse({ ...payload, municipioEmp: "01001" }).success).toBe(false);
  });
  it("does not report a municipality error while the state is empty", () => {
    const result = registroSchema.safeParse({
      ...registrationPayload(values),
      estadoEmp: "",
      municipioEmp: "",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((issue) => issue.path[0] === "municipioEmp"),
      ).toBe(false);
    }
  });
  it("preserves passwords exactly while rejecting UTF-8 over capacity", () => {
    expect(registroSchema.safeParse({ ...registrationPayload(values), contrasenia: "Aa1!" + "é".repeat(35) }).success).toBe(false);
    expect(registroSchema.safeParse({ ...registrationPayload(values), contrasenia: "Aa1!" + "é".repeat(34) }).success).toBe(true);
  });
});
describe("bounded registration requests", () => {
  it("accepts JSON and multipart while leaving no privileged fields implicit", async () => {
    expect((await readRegistration(req(JSON.stringify(registrationPayload(values))))).logo).toBeNull();
    const form = new FormData(); form.set("datos", JSON.stringify(registrationPayload(values))); form.set("logo", new File(["bytes"], "logo.png", { type: "image/png" }));
    const request = new Request("http://localhost:3000/api/auth/registro", { method: "POST", headers: { origin: "http://localhost:3000" }, body: form });
    expect((await readRegistration(request)).logo?.name).toBe("logo.png");
  });
  it("rejects cross origin, wrong type and invalid JSON", async () => {
    await expect(readRegistration(req("{}", "application/json", "https://attacker.example"))).rejects.toMatchObject({ status: 403 });
    await expect(readRegistration(req("{}", "text/plain"))).rejects.toMatchObject({ status: 415 });
    await expect(readRegistration(req("{"))).rejects.toMatchObject({ status: 400 });
  });
  it("checks real streamed size without relying on content length", async () => {
    await expect(readRegistration(req("x".repeat(16 * 1024 + 1)))).rejects.toMatchObject({ status: 413 });
    const form = new FormData(); form.append("datos", "{}"); form.append("datos", "{}");
    await expect(readRegistration(new Request("http://localhost:3000/api/auth/registro", { method: "POST", headers: { origin: "http://localhost:3000" }, body: form }))).rejects.toMatchObject({ status: 400 });
    form.delete("datos"); form.append("datos", "{}"); form.append("rolAdmin", "SUPERADMIN");
    await expect(readRegistration(new Request("http://localhost:3000/api/auth/registro", { method: "POST", headers: { origin: "http://localhost:3000" }, body: form }))).rejects.toMatchObject({ status: 400 });
  });
});
describe("client registration outcomes", () => {
  it("only confirms success on the explicit 201 contract", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"ok":true}', { status: 201 })); vi.stubGlobal("fetch", fetchMock);
    await registerAccount(values, null, new AbortController().signal);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toHaveProperty("contrasenia", values.contraseniaAdmin);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).not.toHaveProperty("confirmarContrasenia");
    fetchMock.mockResolvedValue(new Response('{"ok":true}', { status: 200 }));
    await expect(registerAccount(values, null, new AbortController().signal)).rejects.toBeInstanceOf(RegistrationFailure);
  });
  it("lets the browser choose multipart content type and maps safe errors", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"error":"internal details", "campos":["contrasenia", "logo", "sql"]}', { status: 400 })); vi.stubGlobal("fetch", fetchMock);
    await expect(registerAccount(values, new File(["png"], "a.png"), new AbortController().signal)).rejects.toMatchObject({ fields: { contraseniaAdmin: expect.any(String), logo: expect.any(String) } });
    expect(fetchMock.mock.calls[0][1].headers).toEqual({});
  });
  it.each([409,413,415,500,503])("handles HTTP %i without exposing response bodies", async (status) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("database details", { status })));
    await expect(registerAccount(values, null, new AbortController().signal)).rejects.not.toMatchObject({ message: "database details" });
  });
});

import { describe, expect, it } from "vitest";
import { makeSessionCookieBrowserSession } from "@/lib/auth/session-cookie";

function getCookies(headers: Headers) {
  const headersWithGetSetCookie = headers as Headers & {
    getSetCookie?: () => string[];
  };
  if (typeof headersWithGetSetCookie.getSetCookie === "function") {
    return headersWithGetSetCookie.getSetCookie();
  }

  return headers.get("set-cookie")?.split(/,(?=\s*[^;,=\s]+\s*=)/) ?? [];
}

describe("makeSessionCookieBrowserSession", () => {
  it("removes persistence attributes from active session cookies and chunks", () => {
    const headers = new Headers();
    headers.append(
      "Set-Cookie",
      "next-auth.session-token=token; Path=/; Expires=Tue, 01 Dec 2026 00:00:00 GMT; Max-Age=7200; HttpOnly; SameSite=Lax",
    );
    headers.append(
      "Set-Cookie",
      "__Secure-next-auth.session-token.0=chunk; Path=/; Max-Age=7200; Secure; HttpOnly; SameSite=Lax",
    );

    makeSessionCookieBrowserSession(headers);

    expect(getCookies(headers)).toEqual([
      "next-auth.session-token=token; Path=/; HttpOnly; SameSite=Lax",
      "__Secure-next-auth.session-token.0=chunk; Path=/; Secure; HttpOnly; SameSite=Lax",
    ]);
  });

  it("preserves session cookie deletion headers from sign out", () => {
    const headers = new Headers();
    headers.append(
      "Set-Cookie",
      "next-auth.session-token=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly",
    );
    headers.append(
      "Set-Cookie",
      "__Secure-next-auth.session-token.0=expired; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Secure",
    );
    headers.append(
      "Set-Cookie",
      "next-auth.session-token.1=expired; Path=/; Max-Age=0; HttpOnly",
    );

    const originalCookies = getCookies(headers);
    makeSessionCookieBrowserSession(headers);

    expect(getCookies(headers)).toEqual(originalCookies);
  });

  it("does not change CSRF or other cookies", () => {
    const headers = new Headers();
    const csrfCookie =
      "next-auth.csrf-token=csrf; Path=/; Expires=Tue, 01 Dec 2026 00:00:00 GMT; Max-Age=7200; HttpOnly";
    headers.append("Set-Cookie", csrfCookie);
    headers.append(
      "Set-Cookie",
      "next-auth.session-token=token; Path=/; Max-Age=7200; HttpOnly",
    );

    makeSessionCookieBrowserSession(headers);

    expect(getCookies(headers)).toEqual([
      csrfCookie,
      "next-auth.session-token=token; Path=/; HttpOnly",
    ]);
  });
});

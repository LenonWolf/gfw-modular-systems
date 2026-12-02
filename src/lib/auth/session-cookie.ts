const SESSION_COOKIE_NAME =
  /^(?:__Secure-next-auth\.session-token|next-auth\.session-token)(?:\.\d+)?$/;

function splitCombinedSetCookie(value: string) {
  return value.split(/,(?=\s*[^;,=\s]+\s*=)/);
}

function getSetCookieValues(headers: Headers) {
  const headersWithGetSetCookie = headers as Headers & {
    getSetCookie?: () => string[];
  };
  if (typeof headersWithGetSetCookie.getSetCookie === "function") {
    return headersWithGetSetCookie.getSetCookie();
  }

  const combined = headers.get("set-cookie");
  return combined ? splitCombinedSetCookie(combined) : [];
}

function isDeletionCookie(value: string, attributes: string[]) {
  if (!value || value === '""') return true;

  return attributes.some((attribute) => {
    const separator = attribute.indexOf("=");
    if (separator < 0) return false;

    const name = attribute.slice(0, separator).trim().toLowerCase();
    const attributeValue = attribute.slice(separator + 1).trim();
    if (name === "max-age") {
      const maxAge = Number(attributeValue);
      return Number.isFinite(maxAge) && maxAge <= 0;
    }

    if (name === "expires") {
      const expiresAt = Date.parse(attributeValue);
      return (
        Number.isFinite(expiresAt) &&
        new Date(expiresAt).getUTCFullYear() <= 1970
      );
    }

    return false;
  });
}

function removeSessionCookieLifetime(cookie: string) {
  const attributes = cookie.split(";");
  const cookiePair = attributes.shift() ?? "";
  const separator = cookiePair.indexOf("=");
  if (separator < 0) return cookie;

  const name = cookiePair.slice(0, separator).trim();
  if (!SESSION_COOKIE_NAME.test(name)) return cookie;

  const value = cookiePair.slice(separator + 1).trim();
  if (isDeletionCookie(value, attributes)) return cookie;

  const persistentAttributes = attributes.filter((attribute) => {
    const attributeSeparator = attribute.indexOf("=");
    if (attributeSeparator < 0) return true;
    const attributeName = attribute
      .slice(0, attributeSeparator)
      .trim()
      .toLowerCase();
    return attributeName !== "expires" && attributeName !== "max-age";
  });

  return [cookiePair, ...persistentAttributes].join(";");
}

export function makeSessionCookieBrowserSession(headers: Headers) {
  const cookies = getSetCookieValues(headers);
  const updatedCookies = cookies.map(removeSessionCookieLifetime);
  if (updatedCookies.every((cookie, index) => cookie === cookies[index])) {
    return;
  }

  headers.delete("set-cookie");
  for (const cookie of updatedCookies) {
    headers.append("set-cookie", cookie);
  }
}

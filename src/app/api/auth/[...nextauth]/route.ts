import NextAuth from "next-auth";
import { authOptions } from "@/lib/auth";
import { makeSessionCookieBrowserSession } from "@/lib/auth/session-cookie";

const handler = NextAuth(authOptions);

async function handleAuthRequest(...args: Parameters<typeof handler>) {
  const response = await handler(...args);
  makeSessionCookieBrowserSession(response.headers);
  return response;
}

export { handleAuthRequest as GET, handleAuthRequest as POST };
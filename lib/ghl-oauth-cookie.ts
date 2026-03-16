/**
 * Signed cookie for GHL OAuth state + code_verifier (PKCE).
 * Used only in server-side API routes.
 */

import { createHmac } from "crypto";

const COOKIE_NAME = "ghl_oauth_pkce";
const MAX_AGE_SEC = 600; // 10 minutes

export interface GhlOAuthPayload {
  state: string;
  code_verifier: string;
}

export function signGhlOAuthCookie(payload: GhlOAuthPayload, secret: string): string {
  const data = JSON.stringify(payload);
  const sig = createHmac("sha256", secret).update(data).digest("base64url");
  return Buffer.from(data).toString("base64url") + "." + sig;
}

export function verifyAndParseGhlOAuthCookie(cookieValue: string, secret: string): GhlOAuthPayload | null {
  const dot = cookieValue.indexOf(".");
  if (dot === -1) return null;
  const raw = cookieValue.slice(0, dot);
  const sig = cookieValue.slice(dot + 1);
  try {
    const data = Buffer.from(raw, "base64url").toString("utf8");
    const expected = createHmac("sha256", secret).update(data).digest("base64url");
    if (sig !== expected) return null;
    return JSON.parse(data) as GhlOAuthPayload;
  } catch {
    return null;
  }
}

export const GHL_OAUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  maxAge: MAX_AGE_SEC,
  path: "/",
};

export { COOKIE_NAME };

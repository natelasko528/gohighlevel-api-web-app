/**
 * GET /api/auth/ghl/connect
 * Starts the GoHighLevel OAuth flow: generates state + PKCE, sets signed cookie, redirects to GHL.
 */

import { NextRequest, NextResponse } from "next/server";
import { buildGhlAuthUrl, generateCodeVerifier, generateCodeChallenge } from "@/lib/ghl-oauth";
import { signGhlOAuthCookie, COOKIE_NAME, GHL_OAUTH_COOKIE_OPTIONS } from "@/lib/ghl-oauth-cookie";
import { randomBytes } from "crypto";

export async function GET(request: NextRequest) {
  const clientId = process.env.GHL_CLIENT_ID;
  const clientSecret = process.env.GHL_CLIENT_SECRET;
  const redirectUri = process.env.GHL_OAUTH_REDIRECT_URI;
  const cookieSecret = process.env.GHL_OAUTH_COOKIE_SECRET;

  if (!clientId || !clientSecret || !redirectUri) {
    return NextResponse.json(
      { error: "GHL OAuth not configured (GHL_CLIENT_ID, GHL_CLIENT_SECRET, GHL_OAUTH_REDIRECT_URI)" },
      { status: 500 }
    );
  }
  if (!cookieSecret || cookieSecret.length < 16) {
    return NextResponse.json(
      { error: "GHL_OAUTH_COOKIE_SECRET must be set and at least 16 characters" },
      { status: 500 }
    );
  }

  const state = randomBytes(24).toString("base64url");
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(codeVerifier);

  const authUrl = await buildGhlAuthUrl({
    redirectUri,
    clientId,
    state,
    codeChallenge,
  });

  const signedCookie = signGhlOAuthCookie({ state, code_verifier: codeVerifier }, cookieSecret);

  const res = NextResponse.redirect(authUrl, 302);
  res.cookies.set(COOKIE_NAME, signedCookie, GHL_OAUTH_COOKIE_OPTIONS);
  return res;
}

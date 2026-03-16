/**
 * GoHighLevel OAuth 2.0 helpers with PKCE.
 * Auth URL: marketplace.gohighlevel.com; Token: services.leadconnectorhq.com
 */

import { randomBytes, createHash } from "crypto";

const GHL_AUTH_BASE = "https://marketplace.gohighlevel.com";
const GHL_TOKEN_URL = "https://services.leadconnectorhq.com/oauth/token";

/** Default scopes for app (contacts, conversations, opportunities, social, workflows, etc.) */
export const GHL_DEFAULT_SCOPE =
  "contacts.readonly contacts.write conversations.readonly conversations.write conversations/message.readonly conversations/message.write locations.readonly opportunities.readonly opportunities.write calendars.readonly calendars/events.readonly calendars/events.write socialplanner/post.readonly socialplanner/post.write workflows.readonly workflows.write";

export interface GHLTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  scope?: string;
  locationId?: string;
}

/** Generate a cryptographically random code_verifier (43–128 chars). */
export function generateCodeVerifier(): string {
  return base64UrlEncode(randomBytes(32));
}

/** Base64url encode (no padding). */
function base64UrlEncode(buffer: Buffer | Uint8Array): string {
  const base64 = Buffer.from(buffer).toString("base64");
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** SHA-256 hash and base64url encode for code_challenge (S256). */
export async function generateCodeChallenge(verifier: string): Promise<string> {
  const hash = createHash("sha256").update(verifier).digest();
  return base64UrlEncode(hash);
}

/** Build the GHL authorization URL with state and PKCE. */
export async function buildGhlAuthUrl(params: {
  redirectUri: string;
  clientId: string;
  scope?: string;
  state: string;
  codeChallenge: string;
  codeChallengeMethod?: "S256";
}): Promise<string> {
  const { redirectUri, clientId, scope = GHL_DEFAULT_SCOPE, state, codeChallenge, codeChallengeMethod = "S256" } = params;
  const search = new URLSearchParams({
    response_type: "code",
    redirect_uri: redirectUri,
    client_id: clientId,
    scope,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: codeChallengeMethod,
  });
  return `${GHL_AUTH_BASE}/oauth/chooselocation?${search.toString()}`;
}

/** Exchange authorization code for access and refresh tokens. */
export async function exchangeCodeForTokens(params: {
  code: string;
  redirectUri: string;
  clientId: string;
  clientSecret: string;
  codeVerifier: string;
}): Promise<GHLTokenResponse> {
  const { code, redirectUri, clientId, clientSecret, codeVerifier } = params;
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    client_id: clientId,
    client_secret: clientSecret,
    code_verifier: codeVerifier,
  });

  const res = await fetch(GHL_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GHL token exchange failed: ${res.status} ${text}`);
  }

  const data = (await res.json()) as GHLTokenResponse;
  if (!data.access_token || !data.refresh_token) {
    throw new Error("GHL token response missing access_token or refresh_token");
  }
  return data;
}

/** Refresh access token using refresh_token. */
export async function refreshGhlTokens(params: {
  refreshToken: string;
  clientId: string;
  clientSecret: string;
}): Promise<GHLTokenResponse> {
  const { refreshToken, clientId, clientSecret } = params;
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
  });

  const res = await fetch(GHL_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GHL token refresh failed: ${res.status} ${text}`);
  }

  const data = (await res.json()) as GHLTokenResponse;
  if (!data.access_token || !data.refresh_token) {
    throw new Error("GHL refresh response missing access_token or refresh_token");
  }
  return data;
}

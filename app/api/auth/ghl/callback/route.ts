/**
 * GET /api/auth/ghl/callback
 * OAuth callback: validates state, exchanges code for tokens, stores in Supabase (tokens table), redirects to dashboard.
 */

import { NextRequest, NextResponse } from "next/server";
import { exchangeCodeForTokens } from "@/lib/ghl-oauth";
import { verifyAndParseGhlOAuthCookie, COOKIE_NAME } from "@/lib/ghl-oauth-cookie";
import { getSupabaseServerClient } from "@/lib/supabase-server";

const DASHBOARD_PATH = "/dashboard";
const ERROR_BASE = "/connect";

function getUserId(request: NextRequest): string | null {
  // Optional: use test user from env for manual testing when Supabase Auth (Task 2) is not set up
  const testUserId = process.env.GHL_OAUTH_TEST_USER_ID;
  if (testUserId) return testUserId;
  // Optional: read from query for testing (e.g. ?user_id=uuid)
  const q = request.nextUrl.searchParams.get("user_id");
  if (q) return q;
  // TODO: when Task 2 (Supabase Auth) is done, get user from session here
  return null;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const stateFromProvider = request.nextUrl.searchParams.get("state");
  const errorFromProvider = request.nextUrl.searchParams.get("error");

  const origin = request.nextUrl.origin;
  const toError = (message: string) => NextResponse.redirect(`${origin}${ERROR_BASE}?error=ghl_oauth_failed&message=${encodeURIComponent(message)}`);

  if (errorFromProvider) {
    return toError(errorFromProvider);
  }

  if (!code || !stateFromProvider) {
    return toError("missing_code_or_state");
  }

  const clientId = process.env.GHL_CLIENT_ID;
  const clientSecret = process.env.GHL_CLIENT_SECRET;
  const redirectUri = process.env.GHL_OAUTH_REDIRECT_URI;
  const cookieSecret = process.env.GHL_OAUTH_COOKIE_SECRET;

  if (!clientId || !clientSecret || !redirectUri || !cookieSecret) {
    return toError("server_config");
  }

  const cookieValue = request.cookies.get(COOKIE_NAME)?.value;
  if (!cookieValue) {
    return toError("no_cookie");
  }

  const payload = verifyAndParseGhlOAuthCookie(cookieValue, cookieSecret);
  if (!payload || payload.state !== stateFromProvider) {
    return toError("invalid_state");
  }

  const userId = getUserId(request);
  if (!userId) {
    return toError("user_required");
  }

  let tokens;
  try {
    tokens = await exchangeCodeForTokens({
      code,
      redirectUri,
      clientId,
      clientSecret,
      codeVerifier: payload.code_verifier,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "token_exchange_failed";
    return toError(message);
  }

  const locationId = tokens.locationId ?? "unknown";
  const expiresAt = new Date(Date.now() + tokens.expires_in * 1000).toISOString();

  const supabase = getSupabaseServerClient();

  // Upsert gh_accounts by user_id + gh_account_id (locationId)
  const { data: existingAccount } = await supabase
    .from("gh_accounts")
    .select("id")
    .eq("user_id", userId)
    .eq("gh_account_id", locationId)
    .maybeSingle();

  let ghAccountId: string;
  if (existingAccount?.id) {
    ghAccountId = existingAccount.id;
  } else {
    const { data: inserted, error: insertErr } = await supabase
      .from("gh_accounts")
      .insert({
        user_id: userId,
        gh_account_id: locationId,
        gh_account_name: null,
      })
      .select("id")
      .single();
    if (insertErr || !inserted?.id) {
      return toError("db_insert_failed");
    }
    ghAccountId = inserted.id;
  }

  // Replace tokens for this gh_account (delete existing then insert; schema has no unique on gh_account)
  await supabase.from("tokens").delete().eq("gh_account", ghAccountId);
  const { error: tokenErr } = await supabase.from("tokens").insert({
    gh_account: ghAccountId,
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expires_at: expiresAt,
  });

  if (tokenErr) {
    return toError("token_store_failed");
  }

  const res = NextResponse.redirect(origin + DASHBOARD_PATH, 302);
  res.cookies.delete(COOKIE_NAME);
  return res;
}
